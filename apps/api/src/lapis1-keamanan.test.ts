import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { extract, parseSource } from '@notula/nlp';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';
import { dekripsiKunciApi, enkripsiKunciApi } from './infra/enkripsi-kunci.js';
import { validasiBaseUrlLlm } from './infra/validasi-ssrf.js';
import { BudgetLlmRepository } from './llm/budget.js';
import { jalankanPemeriksaanLapis1 } from './llm/lapis1.js';
import { siapkanCuplikanLapis1 } from './llm/redact.js';

describe('Keamanan AES-256-GCM, Anti-SSRF, Lapis 1 LLM Mock, Cache, & Kuota AC-07', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];

  const kunciEnkripsi = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-t7-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3994',
      DATABASE_PATH: path.join(folderSementara, 'uji-t7.db'),
      SESSION_SECRET: 'rahasia-uji-t7-notula-minimal-32-karakter',
      ENCRYPTION_KEY: kunciEnkripsi,
      ALLOW_LOCAL_LLM_URL: 'false',
      WORKER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'true',
    });
    koneksiDb = bukaBasisData(env.DATABASE_PATH);
    app = buatAplikasi(koneksiDb, env).app;
  });

  afterAll(() => {
    koneksiDb.tutup();
    fs.rmSync(folderSementara, { recursive: true, force: true });
  });

  it('mengenkripsi dan mendekripsi kunci API memakai AES-256-GCM dengan IV unik per penyimpanan', () => {
    const rahasia = 'sk-rahasia-uji-notula-12345';
    const enc1 = enkripsiKunciApi(rahasia, kunciEnkripsi);
    const enc2 = enkripsiKunciApi(rahasia, kunciEnkripsi);

    expect(enc1).toMatch(/^v1:/);
    expect(enc1).not.toBe(enc2);
    expect(enc1).not.toContain(rahasia);
    expect(dekripsiKunciApi(enc1, kunciEnkripsi)).toBe(rahasia);
    expect(dekripsiKunciApi(enc2, kunciEnkripsi)).toBe(rahasia);
  });

  it('menolak alamat metadata cloud 169.254.169.254 tanpa pengecualian dan IP privat saat ALLOW_LOCAL_LLM_URL=false', async () => {
    await expect(
      validasiBaseUrlLlm('http://169.254.169.254/latest/meta-data', true),
    ).rejects.toThrow();
    await expect(
      validasiBaseUrlLlm('http://169.254.169.254/latest/meta-data', false),
    ).rejects.toThrow();
    await expect(validasiBaseUrlLlm('http://127.0.0.1:11434/v1', false)).rejects.toThrow();
    await expect(validasiBaseUrlLlm('http://10.0.0.5:8080/v1', false)).rejects.toThrow();

    // Saat ALLOW_LOCAL_LLM_URL=true, localhost/Ollama diizinkan sementara 169.254.169.254 tetap ditolak.
    const lokal = await validasiBaseUrlLlm('http://127.0.0.1:11434/v1', true);
    expect(lokal.hostname).toBe('127.0.0.1');
  });

  it('menyensor nomor telepon/email di cuplikan dan menjaga endpoint settings/processing & usage tidak membocorkan kunci', async () => {
    const cuplikan = siapkanCuplikanLapis1(
      'Hubungi +62 812-3456-7890 atau email admin@contoh.id untuk kirim berkas.',
      true,
    );
    expect(cuplikan).not.toContain('812-3456-7890');
    expect(cuplikan).not.toContain('admin@contoh.id');

    const agen = request.agent(app);
    await agen
      .post('/api/v1/auth/register')
      .send({ name: 'Penguji T7', email: 'penguji-t7@notula.local', password: 'SandiAman123!' })
      .expect(201);
    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    // 169.254.169.254 ditolak 400 SSRF_DITOLAK di API.
    await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        base_url: 'http://169.254.169.254/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-abc',
      })
      .expect(400);

    // Simpan pengaturan aman dengan domain publik valid.
    const simpanRes = await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        base_url: 'https://api.openai.com/v1',
        model: 'gpt-4o-mini',
        api_key: 'sk-rahasia-cloud-999',
        monthly_budget_usd: 2.5,
        redact_pii: true,
      })
      .expect(200);

    expect(simpanRes.body.settings.has_api_key).toBe(true);
    expect(JSON.stringify(simpanRes.body)).not.toContain('sk-rahasia-cloud-999');

    const ambilRes = await agen.get('/api/v1/settings/processing').expect(200);
    expect(ambilRes.body.settings.has_api_key).toBe(true);
    expect(JSON.stringify(ambilRes.body)).not.toContain('sk-rahasia-cloud-999');

    const usageRes = await agen.get('/api/v1/usage').expect(200);
    expect(usageRes.body.usage.monthly_budget_usd).toBe(2.5);
    expect(usageRes.body.usage.budget_reached).toBe(false);

    // OpenAPI mendokumentasikan /settings/processing dan /usage.
    const spec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(spec.body.paths['/api/v1/settings/processing']).toBeDefined();
    expect(spec.body.paths['/api/v1/usage']).toBeDefined();
  });

  it('memvalidasi keluaran anti-halusinasi, memakai cache hit, dan fallback otomatis ke Lapis 0 saat kuota habis (AC-07)', async () => {
    const agen = request.agent(app);
    await agen
      .post('/api/v1/auth/register')
      .send({ name: 'Uji Lapis1', email: 'lapis1@notula.local', password: 'SandiAman123!' })
      .expect(201);
    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const meRes = await agen.get('/api/v1/me').expect(200);
    const workspaceId = meRes.body.workspace.id as string;

    await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        base_url: 'https://api.openai.com/v1',
        model: 'model-uji-mock',
        api_key: 'sk-uji-mock',
        monthly_budget_usd: 1.0,
        redact_pii: true,
      })
      .expect(200);

    const teks = '14/12/26 09.00 - Dina: Tolong cek lampiran proyek sebelum UTS ya.';
    const parsed = parseSource({
      rawText: teks,
      type: 'text',
      occurredAt: '2026-12-14T09:00:00.000Z',
    });
    const lapis0 = extract(parsed, {
      people: [{ id: 'p1', displayName: 'Dina', aliases: [] }],
      occurredAt: '2026-12-14T09:00:00.000Z',
    });

    let jumlahFetch = 0;
    const mockFetch: typeof fetch = async () => {
      jumlahFetch += 1;
      return new Response(
        JSON.stringify({
          usage: { prompt_tokens: 120, completion_tokens: 40 },
          choices: [
            {
              message: {
                content: JSON.stringify({
                  is_actionable: true,
                  kind: 'task',
                  title: 'Cek lampiran proyek',
                  assignee_name: 'NamaFiktifHalusinasi',
                  due_text: 'besok jam 10',
                  confidence: 0.85,
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    // Panggilan 1: memanggil mockFetch, membuang PJ halusinasi, menyelesaikan due_text via Lapis 0 resolveDates().
    const hasil1 = await jalankanPemeriksaanLapis1({
      db: koneksiDb.db,
      workspaceId,
      encryptionKey: kunciEnkripsi,
      allowLocalLlmUrl: false,
      itemsLapis0: lapis0.items,
      segmenList: parsed.segments,
      people: [{ id: 'p1', displayName: 'Dina', aliases: [] }],
      participants: parsed.participants,
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-14T09:00:00.000Z',
      fetchFn: mockFetch,
    });

    expect(jumlahFetch).toBe(1);
    expect(hasil1.items[0]?.assignee?.name).not.toBe('NamaFiktifHalusinasi');
    expect(hasil1.items[0]?.due?.resolved).toBe(true);
    expect(hasil1.items[0]?.due?.iso).toContain('2026-12-15');

    // Panggilan 2 dengan cuplikan identik: harus memakai llm_cache (jumlahFetch tetap 1).
    await jalankanPemeriksaanLapis1({
      db: koneksiDb.db,
      workspaceId,
      encryptionKey: kunciEnkripsi,
      allowLocalLlmUrl: false,
      itemsLapis0: lapis0.items,
      segmenList: parsed.segments,
      people: [{ id: 'p1', displayName: 'Dina', aliases: [] }],
      participants: parsed.participants,
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-14T09:00:00.000Z',
      fetchFn: mockFetch,
    });
    expect(jumlahFetch).toBe(1);

    // AC-07: jika kuota bulanan habis, sistem otomatis fallback ke Lapis 0 tanpa memanggil fetch.
    const budgetRepo = new BudgetLlmRepository(koneksiDb.db);
    budgetRepo.catatPanggilan(workspaceId, 1000, 1000, 5.0);

    const hasilHabis = await jalankanPemeriksaanLapis1({
      db: koneksiDb.db,
      workspaceId,
      encryptionKey: kunciEnkripsi,
      allowLocalLlmUrl: false,
      itemsLapis0: lapis0.items,
      segmenList: parsed.segments,
      people: [{ id: 'p1', displayName: 'Dina', aliases: [] }],
      participants: parsed.participants,
      tz: 'Asia/Jakarta',
      anchorIso: '2026-12-14T09:00:00.000Z',
      fetchFn: mockFetch,
    });

    expect(jumlahFetch).toBe(1);
    expect(hasilHabis.usedFallbackToRules).toBe(true);
    expect(hasilHabis.items).toEqual(lapis0.items);
  });
});
