import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buatAplikasi } from './app.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

describe('Tanya Proyek Berbasis PostgreSQL tsvector & Sitasi', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];
  const fetchLlmMock = vi.fn<typeof globalThis.fetch>();

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3993',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'true',
      ALLOW_LOCAL_LLM_URL: 'false',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env, { fetchLlm: fetchLlmMock }).app;
  });

  afterAll(async () => {
    await ctxDb.bersihkan();
  });

  it('mencari lintas sumber di satu proyek, mengisolasi proyek/workspace lain, tahan karakter khusus, dan fallback saat kuota habis', async () => {
    const agenA = request.agent(app);
    await agenA
      .post('/api/v1/auth/register')
      .send({ name: 'Raka', email: 'raka-tanya@notula.local', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfA = ((await agenA.get('/api/v1/csrf-token').expect(200)).body as { csrfToken: string })
      .csrfToken;

    const proyek1Id = (
      await agenA
        .post('/api/v1/projects')
        .set('X-CSRF-Token', csrfA)
        .send({ name: 'Proyek Seminar', focus_summary: 'Koordinasi acara seminar', color: 'laut' })
        .expect(201)
    ).body.project.id as string;

    const proyek2Id = (
      await agenA
        .post('/api/v1/projects')
        .set('X-CSRF-Token', csrfA)
        .send({
          name: 'Proyek Rahasia Lain',
          focus_summary: 'Proyek terpisah untuk uji isolasi',
          color: 'batu',
        })
        .expect(201)
    ).body.project.id as string;

    const sumber1Id = (
      await agenA
        .post(`/api/v1/projects/${proyek1Id}/sources`)
        .set('X-CSRF-Token', csrfA)
        .send({
          type: 'text',
          title: 'Notulen Logistik',
          raw_text:
            'Budi: Tolong Rina cek proyektor aula besok pagi.\nDina: Hubungi teknisi 081234567890 jika kabel rusak.',
        })
        .expect(201)
    ).body.source.id as string;

    await agenA
      .post(`/api/v1/projects/${proyek1Id}/sources`)
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'text',
        title: 'Catatan Konsumsi',
        raw_text: 'Teddy: Konsumsi aula disiapkan untuk 80 peserta.',
      })
      .expect(201);

    await agenA
      .post(`/api/v1/projects/${proyek2Id}/sources`)
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'text',
        title: 'Sumber Proyek Lain',
        raw_text: 'Sari: Rahasia proyektor cadangan khusus proyek dua.',
      })
      .expect(201);

    // 1. Mode tanpa LLM (extractive) + pencarian lintas sumber di proyek1 saja.
    const resEkstraktif = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'Bagaimana rencana proyektor aula?' })
      .expect(200);

    expect(resEkstraktif.body.mode).toBe('extractive');
    expect(resEkstraktif.body.total_matched).toBeGreaterThanOrEqual(2);
    expect(
      (resEkstraktif.body.citations as Array<{ quote: string }>).some((c) =>
        c.quote.includes('proyek dua'),
      ),
    ).toBe(false);

    // 2. Kueri dengan karakter khusus tsquery tidak boleh error 500.
    const resKhusus = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'proyektor: "aula"* (teknisi)^?' })
      .expect(200);
    expect(resKhusus.body.total_matched).toBeGreaterThanOrEqual(1);

    // 2b. Kamus 'simple' mengindeks singkatan pendek (PJ, RAB) dan aman untuk tanda baca "cek?", "a&b".
    await agenA
      .post(`/api/v1/projects/${proyek1Id}/sources`)
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'text',
        title: 'Koordinasi RAB',
        raw_text: 'Rina: Cek berkas RAB dan tentukan PJ konsumsi hari ini.',
      })
      .expect(201);

    const resSingkatan = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'Siapa PJ RAB?' })
      .expect(200);
    expect(resSingkatan.body.total_matched).toBeGreaterThanOrEqual(1);

    await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'cek?' })
      .expect(200);

    await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'a&b' })
      .expect(200);

    // 3. Isolasi workspace: pemilik lain mendapat 404.
    const agenB = request.agent(app);
    await agenB
      .post('/api/v1/auth/register')
      .send({ name: 'Sari', email: 'sari-tanya@notula.local', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfB = ((await agenB.get('/api/v1/csrf-token').expect(200)).body as { csrfToken: string })
      .csrfToken;
    await agenB
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfB)
      .send({ question: 'proyektor aula' })
      .expect(404);

    // 4. Mode assisted (LLM palsu) + redaksi PII + filter indeks sitasi halusinasi.
    await agenA
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrfA)
      .send({
        mode: 'cloud',
        base_url: 'https://llm.contoh.example/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-tanya-1234',
        monthly_budget_usd: 1,
        redact_pii: true,
      })
      .expect(200);

    fetchLlmMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  answer: 'Rina diminta memeriksa proyektor aula besok pagi.',
                  cited_indices: [0, 999],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 150, completion_tokens: 40 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const resAssisted = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'teknisi proyektor aula' })
      .expect(200);

    expect(resAssisted.body.mode).toBe('assisted');
    expect(resAssisted.body.answer).toContain('Rina');
    // Indeks halusinasi 999 harus disaring.
    expect(
      (resAssisted.body.citations as Array<{ segment_idx: number }>).every(
        (c) => c.segment_idx !== 999,
      ),
    ).toBe(true);
    // Nomor telepon harus tersensor saat dikirim ke LLM.
    const [, initLlm] = fetchLlmMock.mock.calls[0]!;
    expect(String(initLlm?.body)).not.toContain('081234567890');

    // 5. Fallback otomatis saat kuota habis (batas positif kecil < pemakaian).
    await agenA
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrfA)
      .send({
        mode: 'cloud',
        base_url: 'https://llm.contoh.example/v1',
        model: 'gpt-4o-mini',
        monthly_budget_usd: 0.00001,
        redact_pii: true,
      })
      .expect(200);

    const resKuotaHabis = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'proyektor aula' })
      .expect(200);
    expect(resKuotaHabis.body.mode).toBe('extractive');

    // 6. Jika segmen dihapus oleh retensi (DELETE /raw), mengembalikan respons jujur tanpa mengarang.
    await agenA
      .delete(`/api/v1/sources/${sumber1Id}/raw`)
      .set('X-CSRF-Token', csrfA)
      .expect(200);

    const resSetelahHapus = await agenA
      .post(`/api/v1/projects/${proyek1Id}/ask`)
      .set('X-CSRF-Token', csrfA)
      .send({ question: 'teknisi rusak' })
      .expect(200);
    expect(resSetelahHapus.body.total_matched).toBe(0);
    expect(resSetelahHapus.body.citations).toHaveLength(0);
  });
});
