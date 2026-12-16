import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express, { Router } from 'express';
import { apiReference } from '@scalar/express-api-reference';
import { uraiTrustProxy, type KonfigurasiEnv } from './config/env.js';
import type { KoneksiBasisData } from './db/client.js';
import { buatSpesifikasiOpenApi } from './docs/openapi.js';
import { buatLogger } from './infra/logger.js';
import { buatMiddlewareAuth } from './middleware/auth.js';
import { buatHandlerTokenCsrf, validasiCsrf } from './middleware/csrf.js';
import { buatPenanganGalat } from './middleware/error-handler.js';
import { pasangMiddlewareKeamanan } from './middleware/keamanan.js';
import { buatRateLimiterAuth } from './middleware/rate-limit.js';
import { buatMiddlewareRequestId } from './middleware/request-id.js';
import { AuthRepository } from './modul/auth/auth.repository.js';
import { AuthService } from './modul/auth/auth.service.js';
import { buatRouterAuth } from './modul/auth/auth.routes.js';
import { OrangRepository } from './modul/orang/orang.repository.js';
import { OrangService } from './modul/orang/orang.service.js';
import { buatRouterOrang } from './modul/orang/orang.routes.js';
import { ProyekRepository } from './modul/proyek/proyek.repository.js';
import { ProyekService } from './modul/proyek/proyek.service.js';
import { buatRouterProyek } from './modul/proyek/proyek.routes.js';

export function buatAplikasi(koneksiDb: KoneksiBasisData, env: KonfigurasiEnv) {
  const app = express();
  const pencatat = buatLogger(env.LOG_LEVEL);
  const isProduksi = env.NODE_ENV === 'production';

  app.set('trust proxy', uraiTrustProxy(env.TRUST_PROXY));

  pasangMiddlewareKeamanan(app, env);
  app.use(buatMiddlewareRequestId(pencatat));
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());

  // Cek kesehatan proses dan status WAL SQLite.
  app.get('/health', (_req, res) => {
    const modeWal = koneksiDb.sqlite.pragma('journal_mode', { simple: true });
    res.json({
      ok: true,
      wal: String(modeWal),
      time: new Date().toISOString(),
    });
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

  const authRepo = new AuthRepository(koneksiDb.db, koneksiDb.sqlite);
  const authService = new AuthService(authRepo);
  const wajibAuth = buatMiddlewareAuth(authRepo);
  const rateLimiterAuth = buatRateLimiterAuth(env.NODE_ENV !== 'test');

  const proyekRepo = new ProyekRepository(koneksiDb.db);
  const proyekService = new ProyekService(proyekRepo);

  const orangRepo = new OrangRepository(koneksiDb.db);
  const orangService = new OrangService(orangRepo);

  const routerV1 = Router();
  routerV1.get('/openapi.json', (_req, res) => res.json(dokumenOpenApi));
  routerV1.get('/csrf-token', buatHandlerTokenCsrf(isProduksi));
  routerV1.use(validasiCsrf);
  routerV1.use(buatRouterAuth({ service: authService, wajibAuth, rateLimiterAuth, isProduksi }));
  routerV1.use(buatRouterProyek(proyekService, wajibAuth));
  routerV1.use(buatRouterOrang(orangService, wajibAuth));

  app.use('/api/v1', routerV1);

  // Layani SPA statis di produksi setelah seluruh rute API & dokumentasi terdaftar.
  const folderWebDist = path.resolve(process.cwd(), '../web/dist');
  if (isProduksi && fs.existsSync(folderWebDist)) {
    app.use(express.static(folderWebDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(folderWebDist, 'index.html'));
    });
  }

  app.use(buatPenanganGalat(pencatat));

  return { app, pencatat };
}
