import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';

describe('Header COOP/COEP Selektif & Proxy STT Eksternal', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];
  const fetchSttMock = vi.fn<typeof globalThis.fetch>();

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-stt-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3994',
      DATABASE_PATH: path.join(folderSementara, 'stt.db'),
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      WORKER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'true',
      ALLOW_LOCAL_LLM_URL: 'false',
    });
    koneksiDb = bukaBasisData(env.DATABASE_PATH);
    app = buatAplikasi(koneksiDb, env, { fetchStt: fetchSttMock }).app;
  });

  afterAll(() => {
    koneksiDb.tutup();
    fs.rmSync(folderSementara, { recursive: true, force: true });
  });

  it('memasang COOP/COEP selektif pada aplikasi utama dan membebaskan /api/docs', async () => {
    const resHealth = await request(app).get('/health').expect(200);
    expect(resHealth.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(resHealth.headers['cross-origin-embedder-policy']).toBe('require-corp');
    expect(resHealth.headers['referrer-policy']).toBe('no-referrer');

    const resSpec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(resSpec.headers['cache-control']).toBe('private, no-cache');
    expect(resSpec.body.paths['/api/v1/stt/transcribe']).toBeDefined();

    const resDocs = await request(app).get('/api/docs').expect(200);
    expect(resDocs.headers['cross-origin-embedder-policy']).toBeUndefined();
    expect(resDocs.headers['referrer-policy']).toBe('no-referrer');
  });

  it('memvalidasi ukuran/MIME, anti-SSRF, dan meneruskan transkripsi berdiarisasi dari upstream palsu', async () => {
    const agen = request.agent(app);
    await agen
      .post('/api/v1/auth/register')
      .send({ name: 'Dina', email: 'dina-stt@notula.local', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    // 1. Tolak format MIME tidak diizinkan.
    await agen
      .post('/api/v1/stt/transcribe')
      .set('X-CSRF-Token', csrf)
      .send({
        file_name: 'skrip.exe',
        mime_type: 'application/octet-stream',
        audio_base64: Buffer.from('halo').toString('base64'),
      })
      .expect(400);

    // 2. Tolak SSRF metadata cloud & loopback.
    await agen
      .post('/api/v1/stt/transcribe')
      .set('X-CSRF-Token', csrf)
      .send({
        file_name: 'rapat.mp3',
        mime_type: 'audio/mpeg',
        audio_base64: Buffer.from('mp3-dummy').toString('base64'),
        base_url: 'http://169.254.169.254/latest/v1',
      })
      .expect(400);

    await agen
      .post('/api/v1/stt/transcribe')
      .set('X-CSRF-Token', csrf)
      .send({
        file_name: 'rapat.mp3',
        mime_type: 'audio/mpeg',
        audio_base64: Buffer.from('mp3-dummy').toString('base64'),
        base_url: 'http://127.0.0.1:9999/v1',
      })
      .expect(400);

    // 3. Simpan pengaturan layanan cloud dengan kunci terenkripsi.
    await agen
      .put('/api/v1/settings/processing')
      .set('X-CSRF-Token', csrf)
      .send({
        mode: 'cloud',
        base_url: 'https://stt.contoh.example/v1',
        model: 'whisper-1',
        api_key: 'sk-stt-rahasia-1234',
        monthly_budget_usd: 5,
        redact_pii: true,
      })
      .expect(200);

    // 4. Mock respons STT berdiarisasi (has_speakers: true).
    fetchSttMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          duration: 12.4,
          segments: [
            { start: 0, end: 5.5, speaker: 'Budi', text: 'Rina tolong cek laporan besok.' },
            { start: 5.6, end: 12.4, speaker: 'Rina', text: 'Siap, aku kirim sebelum jam 10.' },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const resDiarisasi = await agen
      .post('/api/v1/stt/transcribe')
      .set('X-CSRF-Token', csrf)
      .send({
        file_name: 'rapat-tim.mp3',
        mime_type: 'audio/mpeg',
        audio_base64: Buffer.from('konten-audio-palsu').toString('base64'),
        language: 'id',
      })
      .expect(200);

    expect(resDiarisasi.body.has_speakers).toBe(true);
    expect(resDiarisasi.body.detected_subformat).toBe('openai_stt');
    expect(resDiarisasi.body.segments).toHaveLength(2);
    expect(resDiarisasi.body.segments[0].speaker_label).toBe('Budi');
    expect(fetchSttMock).toHaveBeenCalledTimes(1);
    const [, initDipanggil] = fetchSttMock.mock.calls[0]!;
    expect((initDipanggil?.headers as Record<string, string>).Authorization).toBe(
      'Bearer sk-stt-rahasia-1234',
    );
  });
});
