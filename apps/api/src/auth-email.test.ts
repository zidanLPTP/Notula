import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { authTokens, sessions, users } from './db/schema.js';
import { ambilStubEmail, resetStubEmail } from './email/resend.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

function ambilTokenDariText(text: string): string {
  const cocok = text.match(/token=([^\s&]+)/);
  if (!cocok?.[1]) {
    throw new Error(`Token tidak ditemukan di isi email: ${text}`);
  }
  return decodeURIComponent(cocok[1]);
}

describe('Alur email auth (AUTH_REQUIRE_EMAIL_VERIFICATION=false)', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3992',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
      ALLOW_LOCAL_LLM_URL: 'false',
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
      APP_URL: 'http://127.0.0.1:5173',
      AUTH_REQUIRE_EMAIL_VERIFICATION: 'false',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  beforeEach(() => {
    resetStubEmail();
  });

  afterAll(async () => {
    await ctxDb?.bersihkan();
  });

  it('register langsung masuk, verifikasi email 1x pakai, dan tolak token kedaluwarsa/ulang', async () => {
    const agen = request.agent(app);
    const daftar = await agen.post('/api/v1/auth/register').send({
      name: 'Zidan Uji',
      email: 'zidan-verif@contoh.id',
      password: 'PasswordKuat123!',
    });

    expect(daftar.status).toBe(201);
    expect(daftar.body.requiresVerification).toBe(false);
    expect(daftar.body.user.emailVerified).toBe(false);

    const emailStub = ambilStubEmail();
    expect(emailStub).toHaveLength(1);
    const tokenVerif = ambilTokenDariText(emailStub[0]!.text);

    // Verifikasi pertama berhasil.
    const verif1 = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenVerif });
    expect(verif1.status).toBe(200);
    expect(verif1.body.emailVerified).toBe(true);

    // Token yang sama tidak bisa dipakai dua kali.
    const verif2 = await request(app)
      .post('/api/v1/auth/verify-email')
      .send({ token: tokenVerif });
    expect(verif2.status).toBe(400);

    // /me mengembalikan emailVerified: true.
    const me = await agen.get('/api/v1/me');
    expect(me.status).toBe(200);
    expect(me.body.user.emailVerified).toBe(true);
  });

  it('anti-enumerasi forgot-password, cooldown 60 detik, invalidasi token lama, dan pencabutan sesi saat reset sandi', async () => {
    const agen = request.agent(app);
    await agen.post('/api/v1/auth/register').send({
      name: 'Siti Reset',
      email: 'siti-reset@contoh.id',
      password: 'PasswordLama123!',
    });
    resetStubEmail();

    // Email tidak terdaftar tetap mengembalikan respons sukses netral.
    const lupaAsing = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'tidak-ada@contoh.id' });
    const lupaAsli = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'siti-reset@contoh.id' });

    expect(lupaAsing.status).toBe(200);
    expect(lupaAsli.status).toBe(200);
    expect(lupaAsing.body).toEqual(lupaAsli.body);
    expect(ambilStubEmail()).toHaveLength(1);
    const tokenReset1 = ambilTokenDariText(ambilStubEmail()[0]!.text);

    // Permintaan kedua dalam < 60 detik tertahan cooldown (tidak kirim email lagi).
    const lupaCooldown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'siti-reset@contoh.id' });
    expect(lupaCooldown.status).toBe(200);
    expect(ambilStubEmail()).toHaveLength(1);

    // Mundurkan created_at token lama 2 menit agar token baru bisa diterbitkan.
    const [pengguna] = await ctxDb.koneksiDb.db
      .select()
      .from(users)
      .where(eq(users.email, 'siti-reset@contoh.id'))
      .limit(1);
    const duaMenitLalu = new Date(Date.now() - 120_000).toISOString();
    await ctxDb.koneksiDb.db
      .update(authTokens)
      .set({ created_at: duaMenitLalu })
      .where(eq(authTokens.user_id, pengguna!.id));

    await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'siti-reset@contoh.id' });
    expect(ambilStubEmail()).toHaveLength(2);
    const tokenReset2 = ambilTokenDariText(ambilStubEmail()[1]!.text);

    // Token pertama sudah hangus ketika token kedua diterbitkan.
    const pakaiTokenLama = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: tokenReset1, password: 'PasswordBaru123!' });
    expect(pakaiTokenLama.status).toBe(400);

    // Reset dengan token terbaru berhasil, mencabut sesi aktif, dan kirim email konfirmasi.
    const resetOk = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: tokenReset2, password: 'PasswordBaru123!' });
    expect(resetOk.status).toBe(200);

    const sisaSesi = await ctxDb.koneksiDb.db
      .select()
      .from(sessions)
      .where(eq(sessions.user_id, pengguna!.id));
    expect(sisaSesi).toHaveLength(0);

    const emailKonfirmasi = ambilStubEmail()[2];
    expect(emailKonfirmasi?.subject).toContain('telah diubah');

    // Sesi lama sudah ditolak.
    const meLama = await agen.get('/api/v1/me');
    expect(meLama.status).toBe(401);

    // Login dengan sandi baru berhasil.
    const loginBaru = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'siti-reset@contoh.id', password: 'PasswordBaru123!' });
    expect(loginBaru.status).toBe(200);
  });

  it('menolak token verifikasi yang sudah kedaluwarsa', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Budi Expired',
      email: 'budi-expired@contoh.id',
      password: 'PasswordKuat123!',
    });
    const token = ambilTokenDariText(ambilStubEmail()[0]!.text);

    const [pengguna] = await ctxDb.koneksiDb.db
      .select()
      .from(users)
      .where(eq(users.email, 'budi-expired@contoh.id'))
      .limit(1);
    await ctxDb.koneksiDb.db
      .update(authTokens)
      .set({ expires_at: new Date(Date.now() - 60_000).toISOString() })
      .where(eq(authTokens.user_id, pengguna!.id));

    const res = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TOKEN_TIDAK_VALID');
  });

  it('change-password wajib login + CSRF, menolak sandi lama salah/sama, dan mencabut sesi perangkat lain', async () => {
    const agen1 = request.agent(app);
    const agen2 = request.agent(app);
    const email = 'ubah-sandi@contoh.id';

    await agen1.post('/api/v1/auth/register').send({
      name: 'Rina Ubah',
      email,
      password: 'PasswordLama123!',
    });
    await agen2.post('/api/v1/auth/login').send({
      email,
      password: 'PasswordLama123!',
    });
    resetStubEmail();

    const csrf1 = (await agen1.get('/api/v1/csrf-token')).body.csrfToken as string;

    // Tanpa login ditolak (setelah CSRF valid).
    const anon = request.agent(app);
    const csrfAnon = (await anon.get('/api/v1/csrf-token')).body.csrfToken as string;
    const resAnon = await anon
      .post('/api/v1/auth/change-password')
      .set('x-csrf-token', csrfAnon)
      .send({
        current_password: 'PasswordLama123!',
        new_password: 'PasswordBaru123!',
      });
    expect(resAnon.status).toBe(401);

    // Sandi baru sama dengan sandi lama ditolak 400.
    const resSama = await agen1
      .post('/api/v1/auth/change-password')
      .set('x-csrf-token', csrf1)
      .send({
        current_password: 'PasswordLama123!',
        new_password: 'PasswordLama123!',
      });
    expect(resSama.status).toBe(400);

    // Sandi lama salah ditolak 400 SANDI_LAMA_SALAH.
    const resSalah = await agen1
      .post('/api/v1/auth/change-password')
      .set('x-csrf-token', csrf1)
      .send({
        current_password: 'BukanSandiIni123!',
        new_password: 'PasswordBaru123!',
      });
    expect(resSalah.status).toBe(400);
    expect(resSalah.body.error.code).toBe('SANDI_LAMA_SALAH');

    // Berhasil mengubah sandi: sesi aktif bertahan, sesi perangkat lain dicabut.
    const resOk = await agen1
      .post('/api/v1/auth/change-password')
      .set('x-csrf-token', csrf1)
      .send({
        current_password: 'PasswordLama123!',
        new_password: 'PasswordBaru123!',
        revoke_other_sessions: true,
      });
    expect(resOk.status).toBe(200);
    expect(resOk.body.ok).toBe(true);
    expect(ambilStubEmail()).toHaveLength(1);
    expect(ambilStubEmail()[0]?.subject).toContain('telah diubah');

    expect((await agen1.get('/api/v1/me')).status).toBe(200);
    expect((await agen2.get('/api/v1/me')).status).toBe(401);

    // Login ulang dengan sandi baru berhasil.
    const loginBaru = await request(app)
      .post('/api/v1/auth/login')
      .send({ email, password: 'PasswordBaru123!' });
    expect(loginBaru.status).toBe(200);
  });
});

describe('Alur email auth (AUTH_REQUIRE_EMAIL_VERIFICATION=true)', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3991',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
      ALLOW_LOCAL_LLM_URL: 'false',
      RESEND_API_KEY: '',
      EMAIL_FROM: '',
      APP_URL: 'http://127.0.0.1:5173',
      AUTH_REQUIRE_EMAIL_VERIFICATION: 'true',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  beforeEach(() => {
    resetStubEmail();
  });

  afterAll(async () => {
    await ctxDb?.bersihkan();
  });

  it('menahan sesi saat register, memblokir login sebelum verifikasi, dan mengizinkan setelah verifikasi', async () => {
    const daftar = await request(app).post('/api/v1/auth/register').send({
      name: 'Wajib Verif',
      email: 'wajib-verif@contoh.id',
      password: 'PasswordKuat123!',
    });
    expect(daftar.status).toBe(201);
    expect(daftar.body.requiresVerification).toBe(true);
    expect(daftar.headers['set-cookie']).toBeUndefined();

    // Login sebelum verifikasi ditolak 403 EMAIL_BELUM_TERVERIFIKASI.
    const loginAwal = await request(app).post('/api/v1/auth/login').send({
      email: 'wajib-verif@contoh.id',
      password: 'PasswordKuat123!',
    });
    expect(loginAwal.status).toBe(403);
    expect(loginAwal.body.error.code).toBe('EMAIL_BELUM_TERVERIFIKASI');

    // Resend dalam cooldown tidak mengirim email tambahan.
    const resend = await request(app)
      .post('/api/v1/auth/resend-verification')
      .send({ email: 'wajib-verif@contoh.id' });
    expect(resend.status).toBe(200);
    expect(ambilStubEmail()).toHaveLength(1);

    // Verifikasi email berhasil lalu login diizinkan.
    const token = ambilTokenDariText(ambilStubEmail()[0]!.text);
    const verif = await request(app).post('/api/v1/auth/verify-email').send({ token });
    expect(verif.status).toBe(200);

    const loginOk = await request(app).post('/api/v1/auth/login').send({
      email: 'wajib-verif@contoh.id',
      password: 'PasswordKuat123!',
    });
    expect(loginOk.status).toBe(200);
    expect(loginOk.body.user.emailVerified).toBe(true);
  });
});
