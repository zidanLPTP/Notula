import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

describe('Header X-Robots-Tag untuk rute privat vs publik', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3994',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
      ALLOW_LOCAL_LLM_URL: 'false',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  afterAll(async () => {
    await ctxDb?.bersihkan();
  });

  it('memasang X-Robots-Tag noindex, nofollow pada /dashboard, /share/token, /s/token, dan rute auth', async () => {
    for (const p of [
      '/dashboard',
      '/share/token',
      '/s/token',
      '/login',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
    ]) {
      const res = await request(app).get(p);
      expect(res.headers['x-robots-tag']).toBe('noindex, nofollow');
    }
  });

  it('tidak memasang X-Robots-Tag noindex pada / maupun /privacy', async () => {
    for (const p of ['/', '/privacy']) {
      const res = await request(app).get(p);
      expect(res.headers['x-robots-tag']).toBeUndefined();
    }
  });
});
