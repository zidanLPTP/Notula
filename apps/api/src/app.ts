import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { Router } from 'express';
import { apiReference } from '@scalar/express-api-reference';
import { uraiTrustProxy, type KonfigurasiEnv } from './config/env.js';
import type { KoneksiBasisData } from './db/client.js';
import { buatSpesifikasiOpenApi } from './docs/openapi.js';
import { CacheLruMemori } from './infra/cache-lru.js';
import { buatLogger } from './infra/logger.js';
import { buatMiddlewareAuth } from './middleware/auth.js';
import { buatHandlerTokenCsrf, validasiCsrf } from './middleware/csrf.js';
import { buatPenanganGalat } from './middleware/error-handler.js';
import { pasangMiddlewareKeamanan } from './middleware/keamanan.js';
import {
  buatRateLimiterAuth,
  buatRateLimiterSumber,
  buatRateLimiterTamu,
} from './middleware/rate-limit.js';
import { buatMiddlewareRequestId } from './middleware/request-id.js';
import { AntreanRepository } from './modul/antrean/antrean.repository.js';
import { PengelolaWorker } from './modul/antrean/worker.js';
import { AuthRepository } from './modul/auth/auth.repository.js';
import { AuthService } from './modul/auth/auth.service.js';
import { buatRouterAuth } from './modul/auth/auth.routes.js';
import { BerbagiRepository } from './modul/berbagi/berbagi.repository.js';
import { buatRouterBerbagi } from './modul/berbagi/berbagi.routes.js';
import { ItemRepository } from './modul/item/item.repository.js';
import { ItemService } from './modul/item/item.service.js';
import { buatRouterItem } from './modul/item/item.routes.js';
import { buatRouterKalenderDanCari } from './modul/kalender/kalender.routes.js';
import { PengaturanRepository } from './modul/pengaturan/pengaturan.repository.js';
import { buatRouterPengaturan } from './modul/pengaturan/pengaturan.routes.js';
import { OrangRepository } from './modul/orang/orang.repository.js';
import { OrangService } from './modul/orang/orang.service.js';
import { buatRouterOrang } from './modul/orang/orang.routes.js';
import { ProposalRepository } from './modul/proposal/proposal.repository.js';
import { ProposalService } from './modul/proposal/proposal.service.js';
import { buatRouterProposal } from './modul/proposal/proposal.routes.js';
import { ProyekRepository } from './modul/proyek/proyek.repository.js';
import { ProyekService } from './modul/proyek/proyek.service.js';
import { buatRouterProyek } from './modul/proyek/proyek.routes.js';
import { SttService, type FungsiFetchStt } from './modul/stt/stt.service.js';
import { buatRouterStt } from './modul/stt/stt.routes.js';
import { BudgetLlmRepository } from './llm/budget.js';
import type { FungsiFetchEmail } from './email/resend.js';
import type { FetchLlmFn } from './llm/adapter.js';
import { DokumenRepository } from './modul/dokumen/dokumen.repository.js';
import { DokumenService } from './modul/dokumen/dokumen.service.js';
import { buatRouterDokumen } from './modul/dokumen/dokumen.routes.js';
import { TanyaRepository } from './modul/tanya/tanya.repository.js';
import { TanyaService } from './modul/tanya/tanya.service.js';
import { buatRouterTanya } from './modul/tanya/tanya.routes.js';
import { SumberRepository } from './modul/sumber/sumber.repository.js';
import { SumberService } from './modul/sumber/sumber.service.js';
import { buatRouterSumber } from './modul/sumber/sumber.routes.js';

export interface OpsiAplikasi {
  fetchStt?: FungsiFetchStt;
  fetchLlm?: FetchLlmFn;
  fetchEmail?: FungsiFetchEmail;
}

export function buatAplikasi(
  koneksiDb: KoneksiBasisData,
  env: KonfigurasiEnv,
  opsi: OpsiAplikasi = {},
) {
  const app = express();
  const pencatat = buatLogger(env.LOG_LEVEL);
  const isProduksi = env.NODE_ENV === 'production';

  app.set('trust proxy', uraiTrustProxy(env.TRUST_PROXY));

  pasangMiddlewareKeamanan(app, env);
  app.use(buatMiddlewareRequestId(pencatat));
  app.use(express.json({ limit: `${env.UPLOAD_MAX_TEXT_KB + 512}kb` }));
  app.use(cookieParser());

  // Cek kesehatan proses dan koneksi pool PostgreSQL.
  app.get(['/health', '/api/v1/health'], async (_req, res, next) => {
    try {
      await koneksiDb.pool.query('SELECT 1');
      res.json({
        ok: true,
        db: 'postgresql',
        time: new Date().toISOString(),
      });
    } catch (err) {
      next(err);
    }
  });

  const dokumenOpenApi = buatSpesifikasiOpenApi();

  if (env.API_DOCS_ENABLED) {
    app.use(
      '/api/docs',
      apiReference({
        content: dokumenOpenApi,
      }),
    );
  }

  const authRepo = new AuthRepository(koneksiDb.db, koneksiDb.pool, koneksiDb.schema);
  const authService = new AuthService(authRepo, {
    requireEmailVerification: env.AUTH_REQUIRE_EMAIL_VERIFICATION,
    appUrl: env.APP_URL,
    corsOrigin: env.CORS_ORIGIN,
    documentsStorageDir: env.DOCUMENTS_STORAGE_DIR,
    emailConfig: {
      nodeEnv: env.NODE_ENV,
      resendApiKey: env.RESEND_API_KEY,
      emailFrom: env.EMAIL_FROM,
      emailReplyTo: env.EMAIL_REPLY_TO,
    },
    fetchEmail: opsi.fetchEmail,
    logger: pencatat,
  });
  const wajibAuth = buatMiddlewareAuth(authRepo);
  const rateLimiterAuth = buatRateLimiterAuth(env.NODE_ENV !== 'test');

  const antreanRepo = new AntreanRepository(koneksiDb.db, koneksiDb.pool);
  const worker = new PengelolaWorker(
    koneksiDb,
    {
      databaseUrl: env.DATABASE_URL,
      poolMax: 2,
      idleTimeoutMs: env.DB_IDLE_TIMEOUT_MS,
      schema: koneksiDb.schema,
    },
    env.WORKER_ENABLED,
    {
      encryptionKey: env.ENCRYPTION_KEY,
      allowLocalLlmUrl: env.ALLOW_LOCAL_LLM_URL,
      envLlm: {
        baseUrl: env.LLM_BASE_URL,
        model: env.LLM_MODEL,
        apiKey: env.LLM_API_KEY,
      },
    },
  );
  void worker.mulai();
  const cacheLru = new CacheLruMemori();

  const proyekRepo = new ProyekRepository(koneksiDb.db);
  const proyekService = new ProyekService(proyekRepo, env.DOCUMENTS_STORAGE_DIR);

  const orangRepo = new OrangRepository(koneksiDb.db);
  const orangService = new OrangService(orangRepo, proyekRepo);

  const sumberRepo = new SumberRepository(koneksiDb.db, koneksiDb.pool, koneksiDb.schema);
  const sumberService = new SumberService(sumberRepo, proyekRepo, env, antreanRepo, worker);
  const rateLimiterSumber = buatRateLimiterSumber(env.NODE_ENV !== 'test');
  const rateLimiterTamu = buatRateLimiterTamu(env.NODE_ENV !== 'test');

  const itemRepo = new ItemRepository(koneksiDb.db);
  const itemService = new ItemService(itemRepo, proyekRepo);

  const proposalRepo = new ProposalRepository(koneksiDb.db);
  const proposalService = new ProposalService(proposalRepo, proyekRepo);

  const berbagiRepo = new BerbagiRepository(koneksiDb.db, koneksiDb.pool);
  const pengaturanRepo = new PengaturanRepository(koneksiDb.db);
  const sttService = new SttService(pengaturanRepo, env, opsi.fetchStt);
  const budgetRepo = new BudgetLlmRepository(koneksiDb.db);
  const dokumenRepo = new DokumenRepository(koneksiDb.db, koneksiDb.pool);
  const dokumenService = new DokumenService(
    dokumenRepo,
    pengaturanRepo,
    budgetRepo,
    env,
    opsi.fetchLlm,
  );
  const tanyaRepo = new TanyaRepository(koneksiDb.db, koneksiDb.pool);
  const tanyaService = new TanyaService(tanyaRepo, pengaturanRepo, budgetRepo, env, opsi.fetchLlm);

  const routerV1 = Router();
  routerV1.get('/openapi.json', (_req, res) => res.json(dokumenOpenApi));
  routerV1.get('/csrf-token', buatHandlerTokenCsrf(isProduksi));
  routerV1.use(validasiCsrf);
  // Invalidasi cache LRU workspace & tamu secara presisi setiap mutasi berhasil.
  routerV1.use((req, res, next) => {
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
      res.on('finish', () => {
        if (res.statusCode < 400) {
          if (req.sesiPemilik?.workspaceId) {
            cacheLru.hapusAwalan(`${req.sesiPemilik.workspaceId}:`);
          }
          if (
            req.path.startsWith('/projects') ||
            req.path.startsWith('/items') ||
            req.path.startsWith('/proposals')
          ) {
            cacheLru.hapusAwalan('shared:');
          }
        }
      });
    }
    next();
  });
  routerV1.use(
    buatRouterBerbagi({
      repo: berbagiRepo,
      cache: cacheLru,
      wajibAuth,
      rateLimiterTamu,
      isProduksi,
    }),
  );
  routerV1.use(buatRouterAuth({ service: authService, wajibAuth, rateLimiterAuth, isProduksi }));
  routerV1.use(buatRouterProyek(proyekService, wajibAuth));
  routerV1.use(buatRouterOrang(orangService, wajibAuth));
  routerV1.use(buatRouterSumber({ service: sumberService, wajibAuth, rateLimiterSumber }));
  routerV1.use(buatRouterItem(itemService, wajibAuth));
  routerV1.use(buatRouterProposal(proposalService, wajibAuth));
  routerV1.use(
    buatRouterKalenderDanCari({
      db: koneksiDb.db,
      pool: koneksiDb.pool,
      cache: cacheLru,
      wajibAuth,
    }),
  );
  routerV1.use(
    buatRouterPengaturan({
      repo: pengaturanRepo,
      env,
      wajibAuth,
    }),
  );
  routerV1.use(buatRouterStt(sttService, wajibAuth, rateLimiterSumber, env.UPLOAD_MAX_AUDIO_MB));
  routerV1.use(
    buatRouterDokumen({
      service: dokumenService,
      wajibAuth,
      rateLimiterSumber,
      maxDocMb: env.UPLOAD_MAX_DOC_MB,
    }),
  );
  routerV1.use(buatRouterTanya({ service: tanyaService, wajibAuth, rateLimiterSumber }));

  app.use('/api/v1', routerV1);

  const awalanNoIndex = [
    '/api',
    '/dashboard',
    '/sources',
    '/review',
    '/board',
    '/items',
    '/calendar',
    '/reminders',
    '/settings',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/verify-email',
    '/share',
    '/s',
  ];

  // Cegah pengindeksan mesin pencari pada seluruh jalur API, autentikasi, dan ruang kerja privat.
  app.use((req, res, next) => {
    const p = req.path;
    const perluNoIndex = awalanNoIndex.some((prefix) => p === prefix || p.startsWith(`${prefix}/`));
    if (perluNoIndex) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    }
    next();
  });

  // Layani SPA statis di produksi setelah seluruh rute API & dokumentasi terdaftar.
  const folderWebDist = path.resolve(process.cwd(), '../web/dist');
  if (isProduksi && fs.existsSync(folderWebDist)) {
    app.get(['/llms.txt', '/robots.txt'], (req, res, next) => {
      const berkas = path.join(folderWebDist, req.path.replace(/^\/+/, ''));
      if (fs.existsSync(berkas)) {
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.sendFile(berkas);
        return;
      }
      next();
    });
    app.get('/sitemap.xml', (_req, res, next) => {
      const berkas = path.join(folderWebDist, 'sitemap.xml');
      if (fs.existsSync(berkas)) {
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.sendFile(berkas);
        return;
      }
      next();
    });
    app.get(['/privacy', '/privacy/'], (_req, res, next) => {
      const berkas = path.join(folderWebDist, 'privacy', 'index.html');
      if (fs.existsSync(berkas)) {
        res.sendFile(berkas);
        return;
      }
      next();
    });
    app.use(express.static(folderWebDist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      if (req.path === '/api' || req.path.startsWith('/api/')) {
        res.status(404).json({
          error: { code: 'TIDAK_DITEMUKAN', message: 'Rute API tidak ditemukan.' },
        });
        return;
      }
      if (req.path.startsWith('/assets/')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(folderWebDist, 'index.html'));
    });
  }

  app.use(buatPenanganGalat(pencatat));

  return { app, pencatat, worker };
}
