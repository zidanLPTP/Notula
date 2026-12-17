import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { bersihkanFisikRetensi, type KoneksiBasisData } from './db/client.js';
import { sessions } from './db/schema.js';
import { buatLogger } from './infra/logger.js';
import { buatPenanganGalat } from './middleware/error-handler.js';
import { hashKataSandi, hashScrypt, verifikasiKataSandi } from './infra/sandi.js';
import { hashToken } from './infra/token.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

describe('Integrasi API Fondasi & Isolasi Notula', () => {
  let ctxDb: KonteksDbUji;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3999',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'true',
    });
    koneksiDb = ctxDb.koneksiDb;
    app = buatAplikasi(koneksiDb, ctxDb.env).app;
  });

  afterAll(async () => {
    await ctxDb.bersihkan();
  });

  async function ambilCsrf(agen: ReturnType<typeof request.agent>): Promise<string> {
    const res = await agen.get('/api/v1/csrf-token').expect(200);
    return (res.body as { csrfToken: string }).csrfToken;
  }

  it('memverifikasi /health PostgreSQL, header keamanan, dan dokumen OpenAPI /api/docs', async () => {
    const resHealth = await request(app).get('/health').expect(200);
    expect(resHealth.body.ok).toBe(true);
    expect(resHealth.body.db).toBe('postgresql');
    expect(resHealth.headers['referrer-policy']).toBe('no-referrer');

    const resSpec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(resSpec.headers['cache-control']).toBe('private, no-cache');
    expect(resSpec.body.openapi).toBe('3.1.0');
    expect(resSpec.body.paths['/api/v1/projects']).toBeDefined();
    expect(resSpec.body.paths['/api/v1/csrf-token']).toBeDefined();

    const resDocs = await request(app).get('/api/docs').expect(200);
    expect(resDocs.text).toContain('scalar');
  });

  it('mendukung hashing password argon2id dan fallback scrypt dengan penanda algoritma', async () => {
    const hashArgon = await hashKataSandi('SandiKuat123');
    expect(hashArgon.startsWith('$argon2id$') || hashArgon.startsWith('$scrypt$')).toBe(true);
    expect(await verifikasiKataSandi('SandiKuat123', hashArgon)).toBe(true);
    expect(await verifikasiKataSandi('Salah123', hashArgon)).toBe(false);

    const hashFallback = await hashScrypt('SandiScrypt123');
    expect(hashFallback.startsWith('$scrypt$')).toBe(true);
    expect(await verifikasiKataSandi('SandiScrypt123', hashFallback)).toBe(true);
    expect(await verifikasiKataSandi('Salah123', hashFallback)).toBe(false);
  });

  it('menjalankan daftar -> simpan token_hash -> wajib CSRF -> sunting profil -> keluar', async () => {
    const agenA = request.agent(app);

    const resDaftar = await agenA
      .post('/api/v1/auth/register')
      .send({ name: 'Dina', email: 'dina@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);

    expect(resDaftar.body.user.email).toBe('dina@contoh.id');
    expect(resDaftar.body.workspace.project_count).toBe(0);

    // Pastikan cookie sesi tidak disimpan mentah di DB (hanya sha256 token_hash).
    const setCookieHeader = resDaftar.headers['set-cookie'];
    const cookieStrings = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : [String(setCookieHeader)];
    const cookieSesi = cookieStrings.find((c) => c.startsWith('notula_session='));
    expect(cookieSesi).toBeDefined();
    const tokenMentah = cookieSesi!.split(';')[0]!.replace('notula_session=', '');
    const seluruhSesiDb = await koneksiDb.db.select().from(sessions);
    expect(seluruhSesiDb.some((s) => s.token_hash === tokenMentah)).toBe(false);
    expect(seluruhSesiDb.some((s) => s.token_hash === hashToken(tokenMentah))).toBe(true);

    // Mutasi tanpa X-CSRF-Token wajib ditolak 403.
    await agenA.patch('/api/v1/me').send({ name: 'Dina Edit' }).expect(403);

    const csrf = await ambilCsrf(agenA);
    const resProfil = await agenA
      .patch('/api/v1/me')
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Dina Aulia', tz: 'Asia/Makassar' })
      .expect(200);
    expect(resProfil.body.user.name).toBe('Dina Aulia');
    expect(resProfil.body.user.tz).toBe('Asia/Makassar');

    await agenA.post('/api/v1/auth/logout').set('X-CSRF-Token', csrf).expect(204);
    await agenA.get('/api/v1/me').expect(401);
  });

  it('mengisolasi proyek dan daftar orang antar workspace pemilik', async () => {
    const agenPemilik1 = request.agent(app);
    await agenPemilik1
      .post('/api/v1/auth/register')
      .send({ name: 'Raka', email: 'raka@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);
    const csrf1 = await ambilCsrf(agenPemilik1);

    const resProyek = await agenPemilik1
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf1)
      .send({
        name: 'Proyek Rahasia Raka',
        focus_summary: 'Membahas evaluasi sistem internal',
        color: 'laut',
      })
      .expect(201);
    const idProyekRaka = resProyek.body.project.id as string;
    expect(resProyek.body.project.category).toBe('lainnya');

    const resOrang = await agenPemilik1
      .post(`/api/v1/projects/${idProyekRaka}/people`)
      .set('X-CSRF-Token', csrf1)
      .send({ display_name: 'Pak Budi', aliases: ['budi'] })
      .expect(201);
    const idOrangRaka = resOrang.body.person.id as string;

    // Pemilik kedua tidak boleh melihat, mengubah, atau menghapus data Raka.
    const agenPemilik2 = request.agent(app);
    await agenPemilik2
      .post('/api/v1/auth/register')
      .send({ name: 'Sari', email: 'sari@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);
    const csrf2 = await ambilCsrf(agenPemilik2);

    const daftarSari = await agenPemilik2.get('/api/v1/projects').expect(200);
    expect(daftarSari.body.projects).toHaveLength(0);

    await agenPemilik2.get(`/api/v1/projects/${idProyekRaka}`).expect(404);
    await agenPemilik2
      .patch(`/api/v1/projects/${idProyekRaka}`)
      .set('X-CSRF-Token', csrf2)
      .send({ name: 'Diambil Alih' })
      .expect(404);
    await agenPemilik2
      .delete(`/api/v1/projects/${idProyekRaka}`)
      .set('X-CSRF-Token', csrf2)
      .expect(404);
    await agenPemilik2
      .delete(`/api/v1/projects/${idProyekRaka}/people/${idOrangRaka}`)
      .set('X-CSRF-Token', csrf2)
      .expect(404);

    // Pemilik 1 arsipkan proyek; setelah proyek diarsipkan, data proyek termasuk anggota mengembalikan 404.
    await agenPemilik1
      .delete(`/api/v1/projects/${idProyekRaka}`)
      .set('X-CSRF-Token', csrf1)
      .expect(204);
    await agenPemilik1.get(`/api/v1/projects/${idProyekRaka}`).expect(404);
    await agenPemilik1
      .delete(`/api/v1/projects/${idProyekRaka}/people/${idOrangRaka}`)
      .set('X-CSRF-Token', csrf1)
      .expect(404);

    // Proyek muncul di daftar arsip pemilik 1 (bukan pemilik 2), dapat dipulihkan, dan dihapus permanen.
    const arsipRes = await agenPemilik1.get('/api/v1/projects/archived').expect(200);
    expect(
      (arsipRes.body.projects as Array<{ id: string }>).some((p) => p.id === idProyekRaka),
    ).toBe(true);
    const arsipSari = await agenPemilik2.get('/api/v1/projects/archived').expect(200);
    expect(arsipSari.body.projects).toHaveLength(0);

    await agenPemilik2
      .post(`/api/v1/projects/${idProyekRaka}/restore`)
      .set('X-CSRF-Token', csrf2)
      .expect(404);
    await agenPemilik1
      .post(`/api/v1/projects/${idProyekRaka}/restore`)
      .set('X-CSRF-Token', csrf1)
      .expect(200);
    await agenPemilik1.get(`/api/v1/projects/${idProyekRaka}`).expect(200);

    await agenPemilik2
      .delete(`/api/v1/projects/${idProyekRaka}/permanent`)
      .set('X-CSRF-Token', csrf2)
      .expect(404);
    await agenPemilik1
      .delete(`/api/v1/projects/${idProyekRaka}/permanent`)
      .set('X-CSRF-Token', csrf1)
      .expect(204);
    await agenPemilik1.get(`/api/v1/projects/${idProyekRaka}`).expect(404);
    const arsipSetelahHapus = await agenPemilik1.get('/api/v1/projects/archived').expect(200);
    expect(
      (arsipSetelahHapus.body.projects as Array<{ id: string }>).some(
        (p) => p.id === idProyekRaka,
      ),
    ).toBe(false);
  });

  it('mengekspor data akun JSON dan menghapus akun beserta seluruh datanya', async () => {
    const agenEkspor = request.agent(app);
    await agenEkspor
      .post('/api/v1/auth/register')
      .send({ name: 'Tika', email: 'tika@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfEkspor = await ambilCsrf(agenEkspor);

    await agenEkspor
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrfEkspor)
      .send({
        name: 'Proyek Ekspor',
        focus_summary: 'Menguji ekspor JSON dan hapus akun',
        color: 'laut',
      })
      .expect(201);

    const resEkspor = await agenEkspor.get('/api/v1/account/export.json').expect(200);
    expect(resEkspor.headers['content-disposition']).toContain('attachment');
    expect(resEkspor.body.user.email).toBe('tika@contoh.id');
    expect(resEkspor.body.projects).toHaveLength(1);

    await agenEkspor.delete('/api/v1/account').set('X-CSRF-Token', csrfEkspor).expect(204);
    await agenEkspor.get('/api/v1/me').expect(401);
  });

  it('memverifikasi 100% endpoint /api/v1/* terdokumentasi di /api/v1/openapi.json', async () => {
    const resSpec = await request(app).get('/api/v1/openapi.json').expect(200);
    const paths = resSpec.body.paths as Record<string, Record<string, unknown>>;

    const daftarRute: Array<{ method: string; path: string }> = [];
    function kumpulRute(stack: unknown[], awalan = '') {
      for (const layer of stack as Array<{
        route?: { path: string; methods: Record<string, boolean> };
        handle?: { stack?: unknown[] };
      }>) {
        if (layer.route) {
          const penuh = `${awalan}${layer.route.path === '/' ? '' : layer.route.path}`;
          if (penuh.startsWith('/api/v1/') && penuh !== '/api/v1/openapi.json') {
            const pathOpenApi = penuh.replace(/:([A-Za-z0-9_]+)/g, '{$1}');
            for (const [m, aktif] of Object.entries(layer.route.methods)) {
              if (aktif) daftarRute.push({ method: m.toLowerCase(), path: pathOpenApi });
            }
          }
        } else if (layer.handle?.stack) {
          kumpulRute(layer.handle.stack, awalan || '/api/v1');
        }
      }
    }

    const routerApp = (
      app as unknown as {
        router?: { stack?: unknown[] };
        _router?: { stack?: unknown[] };
      }
    );
    kumpulRute(routerApp.router?.stack ?? routerApp._router?.stack ?? []);
    expect(daftarRute.length).toBeGreaterThan(20);

    for (const r of daftarRute) {
      expect(paths[r.path], `Path ${r.path} belum ada di OpenAPI`).toBeDefined();
      expect(
        paths[r.path]?.[r.method],
        `Method ${r.method.toUpperCase()} ${r.path} belum ada di OpenAPI`,
      ).toBeDefined();
    }
  });

  it('memeriksa GET /api/v1/health, bersihkanFisikRetensi di luar transaksi, dan pemetaan kode error PostgreSQL', async () => {
    const resHealth = await request(app).get('/api/v1/health').expect(200);
    expect(resHealth.body.ok).toBe(true);
    expect(resHealth.body.db).toBe('postgresql');

    await expect(bersihkanFisikRetensi(koneksiDb.pool, koneksiDb.schema)).resolves.toBeUndefined();

    const penangan = buatPenanganGalat(buatLogger('silent'));
    const panggil = (err: unknown) => {
      let statusKode = 0;
      let payload: unknown;
      const resPalsu = {
        status(kode: number) {
          statusKode = kode;
          return this;
        },
        json(isi: unknown) {
          payload = isi;
          return this;
        },
      };
      penangan(
        err,
        { path: '/uji', method: 'POST' } as never,
        resPalsu as never,
        (() => {}) as never,
      );
      return { statusKode, payload: payload as { error: { code: string } } };
    };

    expect(panggil({ code: '23505' })).toEqual({
      statusKode: 409,
      payload: { error: { code: 'DATA_SUDAH_ADA', message: 'Data yang sama sudah terdaftar.' } },
    });
    expect(panggil({ cause: { code: '23503' } }).statusKode).toBe(400);
    expect(panggil({ cause: { code: '22P02' } }).statusKode).toBe(400);
  });
});
