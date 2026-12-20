import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseSource } from '@notula/nlp';
import { buatAplikasi } from './app.js';
import { aiSettings, sources } from './db/schema.js';
import { BudgetLlmRepository } from './llm/budget.js';
import { jalankanEkstraksiLlmUtama, pecahChunkSegmen } from './llm/utama.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';
import { eq } from 'drizzle-orm';

describe('Mode LLM Utama dengan Fallback Otomatis ke NLP Lokal V2', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3997',
      SESSION_SECRET: 'rahasia-uji-llm-utama-notula-minimal-32-karakter',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      LOG_LEVEL: 'silent',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  afterAll(async () => {
    await ctxDb.bersihkan();
  });

  async function siapkanWorkspace(email: string) {
    const agen = request.agent(app);
    const reg = await agen
      .post('/api/v1/auth/register')
      .send({ name: 'Penguji Utama', email, password: 'PasswordKuat123!' })
      .expect(201);
    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;
    const workspaceId = (reg.body as { workspace: { id: string } }).workspace.id;

    await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        extraction_strategy: 'llm_first',
        base_url: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-uji-palsu-123',
        monthly_budget_usd: 5,
        redact_pii: true,
      })
      .expect(200);

    return { agen, csrf, workspaceId };
  }

  it('menyimpan extraction_strategy, menyamarkan PII, memetakan @dito, membuang halusinasi, dan mencatat cache hit', async () => {
    const { agen, csrf, workspaceId } = await siapkanWorkspace('utama-sukses@contoh.id');

    const resGet = await agen.get('/api/v1/settings/processing').expect(200);
    expect(resGet.body.settings.extraction_strategy).toBe('llm_first');

    const parsed = parseSource({
      rawText: [
        '17/12/26 09.00 - Bowo: Tolong @dito kirim draft ke keuangan@contoh.id atau 081234567890 besok jam 10.',
        '17/12/26 09.01 - Dito: Siap, besok jam 10 beres.',
      ].join('\n'),
      type: 'text',
      occurredAt: '2026-12-17T09:00:00+07:00',
    });

    let bodyTerkirim = '';
    let jumlahFetch = 0;
    const mockFetch: typeof fetch = async (_url, init) => {
      jumlahFetch += 1;
      bodyTerkirim = String(init?.body ?? '');
      return new Response(
        JSON.stringify({
          usage: { prompt_tokens: 200, completion_tokens: 80 },
          choices: [
            {
              message: {
                content: JSON.stringify({
                  items: [
                    {
                      kind: 'task',
                      title: 'Kirim draft ke bagian keuangan',
                      assignee_name: '@dito',
                      due_text: 'besok jam 10',
                      confidence: 0.9,
                      evidenceSegmentIds: [1],
                      evidenceQuote: 'Tolong @dito kirim draft',
                    },
                    {
                      kind: 'task',
                      title: 'Item halusinasi segmen palsu',
                      assignee_name: 'Bima',
                      due_text: null,
                      confidence: 0.95,
                      evidenceSegmentIds: [999],
                      evidenceQuote: 'Tidak ada di teks',
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const hasil1 = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [{ id: 'p-dito', displayName: 'Dito', aliases: [] }],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: mockFetch,
    });

    expect(hasil1.berhasil).toBe(true);
    expect(jumlahFetch).toBe(1);
    // PII disamarkan sebelum dikirim ke fetch
    expect(bodyTerkirim).not.toContain('keuangan@contoh.id');
    expect(bodyTerkirim).not.toContain('081234567890');
    // Halusinasi segmen #999 dibuang; @dito dipetakan ke Dito
    expect(hasil1.items).toHaveLength(1);
    expect(hasil1.items[0]?.assignee?.name).toBe('Dito');
    expect(hasil1.items[0]?.assignee?.personId).toBe('p-dito');
    expect(hasil1.items[0]?.due?.iso).toContain('2026-12-18');

    // Panggilan kedua identik -> memakai cache tanpa fetch baru
    const hasil2 = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [{ id: 'p-dito', displayName: 'Dito', aliases: [] }],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: mockFetch,
    });

    expect(hasil2.berhasil).toBe(true);
    expect(jumlahFetch).toBe(1);

    const kuotaRes = await agen.get('/api/v1/usage').expect(200);
    expect(kuotaRes.body.usage.calls).toBe(1);
    expect(kuotaRes.body.usage.cache_hits).toBe(1);
    void csrf;
  });

  it('otomatis fallback dengan alasan tepat saat 429, timeout, JSON rusak, atau kuota habis', async () => {
    const { workspaceId } = await siapkanWorkspace('utama-fallback@contoh.id');
    const parsed = parseSource({
      rawText: '17/12/26 09.00 - Bowo: Tolong Dito cek lampiran besok jam 10.',
      type: 'text',
      occurredAt: '2026-12-17T09:00:00+07:00',
    });

    // 1. 429 Rate Limit
    const res429 = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () => new Response('rate limit', { status: 429 }),
    });
    expect(res429.berhasil).toBe(false);
    expect(res429.alasanFallback).toBe('rate_limit');

    // 2. Timeout (AbortError)
    const resTimeout = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
      },
    });
    expect(resTimeout.berhasil).toBe(false);
    expect(resTimeout.alasanFallback).toBe('timeout');

    // 3. JSON rusak
    const resRusak = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'bukan json valid' } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    });
    expect(resRusak.berhasil).toBe(false);
    expect(resRusak.alasanFallback).toBe('invalid_response');

    // 4. Anggaran bulanan habis
    const budgetRepo = new BudgetLlmRepository(ctxDb.koneksiDb.db);
    await budgetRepo.catatPanggilan(workspaceId, 1000, 1000, 5.5);
    const resHabis = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () => new Response('', { status: 200 }),
    });
    expect(resHabis.berhasil).toBe(false);
    expect(resHabis.alasanFallback).toBe('budget_exhausted');
  });

  it('melakukan chunking dengan overlap dan deduplikasi item tanpa duplikat pada sumber > 120 segmen', async () => {
    const { workspaceId } = await siapkanWorkspace('utama-chunk@contoh.id');
    const baris = Array.from(
      { length: 130 },
      (_, idx) =>
        `17/12/26 09.${String(idx % 60).padStart(2, '0')} - Bowo: Catatan segmen ke-${idx + 1}.`,
    ).join('\n');
    const parsed = parseSource({
      rawText: baris,
      type: 'text',
      occurredAt: '2026-12-17T09:00:00+07:00',
    });

    const chunks = pecahChunkSegmen(parsed.segments);
    expect(chunks.length).toBe(2);
    expect(chunks[0]!.length).toBe(120);
    // Overlap 5 segmen: seg #116..#120 muncul di kedua chunk
    expect(chunks[1]![0]!.idx).toBe(116);

    let callIdx = 0;
    const hasil = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () => {
        callIdx += 1;
        return new Response(
          JSON.stringify({
            usage: { prompt_tokens: 150, completion_tokens: 50 },
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    items: [
                      {
                        kind: 'task',
                        title: 'Periksa catatan segmen ke-118',
                        assignee_name: null,
                        due_text: null,
                        confidence: callIdx === 1 ? 0.8 : 0.88,
                        evidenceSegmentIds: [118],
                        evidenceQuote: 'Catatan segmen ke-118',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      },
    });

    expect(hasil.berhasil).toBe(true);
    expect(hasil.llmCalls).toBe(2);
    // Item overlap pada segmen #118 terdeduplikasi menjadi 1
    expect(hasil.items).toHaveLength(1);
    expect(hasil.items[0]?.confidence).toBe(0.88);
  });

  it('worker antrean fallback penuh ke NLP Lokal V2 dan mencatat jalurHasil fallback_lokal di sources.meta', async () => {
    const { agen, csrf, workspaceId } = await siapkanWorkspace('utama-worker@contoh.id');

    // Simulasikan anggaran habis agar worker langsung fallback otomatis tanpa jaringan eksternal
    const budgetRepo = new BudgetLlmRepository(ctxDb.koneksiDb.db);
    await budgetRepo.catatPanggilan(workspaceId, 1000, 1000, 5.1);

    const proyekRes = await agen
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Proyek Worker Fallback', focus_summary: 'Uji fallback otomatis', color: 'laut' })
      .expect(201);
    const projectId = (proyekRes.body as { project: { id: string } }).project.id;

    const sumberRes = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Obrolan Fallback',
        occurred_at: '2026-12-17T09:00:00+07:00',
        raw_text: '17/12/26 09.00 - Bowo: Tolong Dito kirim berkas laporan besok jam 10.',
      })
      .expect(201);
    const sourceId = (sumberRes.body as { source: { id: string } }).source.id;

    // Jalankan satu kali worker lewat endpoint / atau langsung panggil jalankanEkstraksiSumber
    const { jalankanEkstraksiSumber } = await import('./modul/antrean/pekerja-ekstraksi.js');
    await jalankanEkstraksiSumber(
      ctxDb.koneksiDb,
      { sourceId, mode: 'initial' },
      {
        encryptionKey: ctxDb.env.ENCRYPTION_KEY,
        allowLocalLlmUrl: false,
      },
    );

    const [rowSumber] = await ctxDb.koneksiDb.db
      .select()
      .from(sources)
      .where(eq(sources.id, sourceId))
      .limit(1);
    expect(rowSumber?.status).toBe('done');
    expect((rowSumber?.meta as { modeEkstraksi?: string; jalurHasil?: string; alasanFallback?: string })?.modeEkstraksi).toBe('llm_first');
    expect((rowSumber?.meta as { jalurHasil?: string })?.jalurHasil).toBe('fallback_lokal');
    expect((rowSumber?.meta as { alasanFallback?: string })?.alasanFallback).toBe('budget_exhausted');
    void aiSettings;
  });

  it('anggaran bulanan 0 berarti tanpa batas biaya dan tidak memicu budget_exhausted', async () => {
    const { agen, csrf, workspaceId } = await siapkanWorkspace('utama-gratis@contoh.id');

    await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        extraction_strategy: 'llm_first',
        base_url: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-uji-gratis-0',
        monthly_budget_usd: 0,
        redact_pii: true,
      })
      .expect(200);

    const budgetRepo = new BudgetLlmRepository(ctxDb.koneksiDb.db);
    await budgetRepo.catatPanggilan(workspaceId, 500, 200, 0.25);

    const ringkasan = await budgetRepo.ambilStatistikBulan(workspaceId);
    expect(ringkasan.monthly_budget_usd).toBe(0);
    expect(ringkasan.budget_reached).toBe(false);

    const parsed = parseSource({
      rawText: '17/12/26 09.00 - Bowo: Tolong Dito kirim draf laporan besok.',
      type: 'text',
      occurredAt: '2026-12-17T09:00:00+07:00',
    });
    const hasil = await jalankanEkstraksiLlmUtama({
      db: ctxDb.koneksiDb.db,
      workspaceId,
      encryptionKey: ctxDb.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: false,
      segmenList: parsed.segments,
      people: [],
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-17T09:00:00+07:00',
      fetchFn: async () =>
        new Response(
          JSON.stringify({
            usage: { prompt_tokens: 100, completion_tokens: 40 },
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    items: [
                      {
                        kind: 'task',
                        title: 'Kirim draf laporan',
                        assignee_name: 'Dito',
                        due_text: 'besok',
                        confidence: 0.9,
                        evidenceSegmentIds: [1],
                        evidenceQuote: 'Tolong Dito kirim draf laporan besok.',
                      },
                    ],
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    });

    expect(hasil.berhasil).toBe(true);
    expect(hasil.alasanFallback).toBeUndefined();
    expect(hasil.items).toHaveLength(1);
  });

  it('pilihanMesin lokal melewati layanan lanjutan dan mencatat jalurHasil bawaan', async () => {
    const { agen, csrf } = await siapkanWorkspace('utama-paksa-lokal@contoh.id');

    const proyekRes = await agen
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf)
      .send({ name: 'Proyek Mesin Bawaan', focus_summary: 'Uji pilihanMesin lokal', color: 'laut' })
      .expect(201);
    const projectId = (proyekRes.body as { project: { id: string } }).project.id;

    const sumberRes = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Obrolan Bawaan',
        occurred_at: '2026-12-17T09:00:00+07:00',
        raw_text: '17/12/26 09.00 - Bowo: Tolong Dito kirim berkas laporan besok jam 10.',
        pilihanMesin: 'lokal',
      })
      .expect(201);
    const sourceId = (sumberRes.body as { source: { id: string } }).source.id;

    const fetchAsli = globalThis.fetch;
    let fetchTerpanggil = 0;
    globalThis.fetch = (async () => {
      fetchTerpanggil += 1;
      throw new Error('Tidak boleh memanggil layanan eksternal saat pilihanMesin=lokal');
    }) as typeof fetch;

    try {
      const { jalankanEkstraksiSumber } = await import('./modul/antrean/pekerja-ekstraksi.js');
      await jalankanEkstraksiSumber(
        ctxDb.koneksiDb,
        { sourceId, mode: 'initial' },
        {
          encryptionKey: ctxDb.env.ENCRYPTION_KEY,
          allowLocalLlmUrl: false,
        },
      );
    } finally {
      globalThis.fetch = fetchAsli;
    }

    expect(fetchTerpanggil).toBe(0);
    const [rowSumber] = await ctxDb.koneksiDb.db
      .select()
      .from(sources)
      .where(eq(sources.id, sourceId))
      .limit(1);
    expect(rowSumber?.status).toBe('done');
    expect((rowSumber?.meta as { pilihanMesin?: string })?.pilihanMesin).toBe('lokal');
    expect((rowSumber?.meta as { modeEkstraksi?: string })?.modeEkstraksi).toBe('off');
    expect((rowSumber?.meta as { jalurHasil?: string })?.jalurHasil).toBe('bawaan');
  });
});
