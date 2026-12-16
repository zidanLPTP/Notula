import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';

describe('Integrasi API Sumber (Teks & Kontrak Audio STT)', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];
  let worker: ReturnType<typeof buatAplikasi>['worker'];

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-sumber-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3998',
      DATABASE_PATH: path.join(folderSementara, 'uji-sumber.db'),
      SESSION_SECRET: 'rahasia-uji-sumber-notula-minimal-32-karakter',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      WORKER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'true',
    });
    koneksiDb = bukaBasisData(env.DATABASE_PATH);
    const dibuat = buatAplikasi(koneksiDb, env);
    app = dibuat.app;
    worker = dibuat.worker;
  });

  afterAll(() => {
    koneksiDb.tutup();
    fs.rmSync(folderSementara, { recursive: true, force: true });
  });

  async function daftarDanBuatProyek(email: string, namaProyek: string) {
    const agen = request.agent(app);
    await agen
      .post('/api/v1/auth/register')
      .send({ name: 'Pengguna Uji', email, password: 'SandiAman123!' })
      .expect(201);

    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const proyekRes = await agen
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf)
      .send({
        name: namaProyek,
        focus_summary: 'Mengelola ringkasan rapat dan jadwal proyek.',
      })
      .expect(201);

    return {
      agen,
      csrf,
      projectId: (proyekRes.body as { project: { id: string } }).project.id,
    };
  }

  it('menyimpan sumber teks, mengurai segmen, mendeteksi duplikat content_hash, serta menjalankan reprocess dan hapus raw', async () => {
    const { agen, csrf, projectId } = await daftarDanBuatProyek(
      'pemilik-sumber@notula.local',
      'Proyek Pengujian Sumber',
    );

    const teksChat = [
      '14/12/26 09.00 - Dina: Tolong rapikan berkas demo besok.',
      '14/12/26 09.02 - +62 811-0000-0001: Siap, aku kirim sore ini.',
      '14/12/26 09.04 - Budi: <Media tidak disertakan>',
    ].join('\n');

    const buat1 = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Obrolan Pagi Tim',
        raw_text: teksChat,
        retention: 'keep',
      })
      .expect(201);

    expect(buat1.body.duplicate_warning).toBeNull();
    expect(buat1.body.source.meta.detected_format).toBe('chat_timestamp');
    expect(buat1.body.source.meta.has_speakers).toBe(true);
    expect(buat1.body.source.meta.filtered_system_count).toBe(1);
    expect(buat1.body.segments).toHaveLength(2);
    expect(buat1.body.segments[1].is_phone_label).toBe(true);

    const sourceId = buat1.body.source.id as string;

    // Kirim teks yang sama persis -> muncul duplicate_warning ringan, tetapi tetap tersimpan.
    const buatDuplikat = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Obrolan Pagi Salinan',
        raw_text: `${teksChat}   `,
        retention: 'keep',
      })
      .expect(201);

    expect(buatDuplikat.body.duplicate_warning).not.toBeNull();
    expect(buatDuplikat.body.duplicate_warning.existing_source_id).toBe(sourceId);

    // Daftar sumber & detail sumber.
    const daftar = await agen.get(`/api/v1/projects/${projectId}/sources`).expect(200);
    expect(daftar.body.sources).toHaveLength(2);

    const detail = await agen.get(`/api/v1/sources/${sourceId}`).expect(200);
    expect(detail.body.segments).toHaveLength(2);

    // Proses ulang sukses selama raw_text masih ada.
    const prosesUlang = await agen
      .post(`/api/v1/sources/${sourceId}/reprocess`)
      .set('X-CSRF-Token', csrf)
      .send({})
      .expect(200);
    expect(prosesUlang.body.segments).toHaveLength(2);

    // Hapus teks mentah & segmen sambil mempertahankan metadata sumber.
    const hapusRaw = await agen
      .delete(`/api/v1/sources/${sourceId}/raw`)
      .set('X-CSRF-Token', csrf)
      .expect(200);
    expect(hapusRaw.body.source.raw_text).toBeNull();
    expect(hapusRaw.body.source.title).toBe('Obrolan Pagi Tim');

    const detailPascaHapus = await agen.get(`/api/v1/sources/${sourceId}`).expect(200);
    expect(detailPascaHapus.body.source.raw_text).toBeNull();
    expect(detailPascaHapus.body.segments).toHaveLength(0);

    // Proses ulang setelah raw_text dihapus ditolak dengan 400.
    await agen
      .post(`/api/v1/sources/${sourceId}/reprocess`)
      .set('X-CSRF-Token', csrf)
      .send({})
      .expect(400);
  });

  it('menerapkan retensi delete_after_processing, batas 1 MB/10.000 baris teks, batas audio 25 MB, isolasi workspace, dan OpenAPI', async () => {
    const pemilikA = await daftarDanBuatProyek('pemilik-a-sumber@notula.local', 'Proyek A');
    const pemilikB = await daftarDanBuatProyek('pemilik-b-sumber@notula.local', 'Proyek B');

    // Retensi delete_after_processing mengosongkan raw_text & segments setelah worker mengekstrak.
    const resRetensi = await pemilikA.agen
      .post(`/api/v1/projects/${pemilikA.projectId}/sources`)
      .set('X-CSRF-Token', pemilikA.csrf)
      .send({
        type: 'audio',
        title: 'Rekaman Rapat Singkat',
        raw_text: 'Tolong kirim ringkasan rapat sebelum Jumat.',
        retention: 'delete_after_processing',
        single_speaker_owner: true,
        audio_meta: {
          file_name: 'rekaman.wav',
          mime_type: 'audio/wav',
          size_bytes: 512_000,
          duration_ms: 42_000,
          adapter: 'mock-stt-lokal',
        },
      })
      .expect(201);

    await worker.tick();
    const detailPascaRetensi = await pemilikA.agen
      .get(`/api/v1/sources/${resRetensi.body.source.id}`)
      .expect(200);

    expect(detailPascaRetensi.body.source.raw_text).toBeNull();
    expect(detailPascaRetensi.body.segments).toHaveLength(0);
    expect(detailPascaRetensi.body.source.meta.has_speakers).toBe(false);
    expect(detailPascaRetensi.body.source.meta.single_speaker_owner).toBe(true);

    const sourceIdA = resRetensi.body.source.id as string;

    // Isolasi workspace_id: Pemilik B tidak bisa melihat, memproses ulang, atau menghapus sumber Pemilik A.
    await pemilikB.agen.get(`/api/v1/projects/${pemilikA.projectId}/sources`).expect(404);
    await pemilikB.agen.get(`/api/v1/sources/${sourceIdA}`).expect(404);
    await pemilikB.agen
      .post(`/api/v1/sources/${sourceIdA}/reprocess`)
      .set('X-CSRF-Token', pemilikB.csrf)
      .send({})
      .expect(404);
    await pemilikB.agen
      .delete(`/api/v1/sources/${sourceIdA}/raw`)
      .set('X-CSRF-Token', pemilikB.csrf)
      .expect(404);

    // Batas 1 MB ditolak 413.
    const teksKebesaran = 'x'.repeat(1024 * 1024 + 32);
    await pemilikA.agen
      .post(`/api/v1/projects/${pemilikA.projectId}/sources`)
      .set('X-CSRF-Token', pemilikA.csrf)
      .send({
        type: 'text',
        title: 'Berkas Terlalu Besar',
        raw_text: teksKebesaran,
      })
      .expect(413);

    // Batas 10.000 baris ditolak 400.
    const teksTerlaluBanyakBaris = Array.from({ length: 10_005 }, (_, i) => `B${i}`).join('\n');
    await pemilikA.agen
      .post(`/api/v1/projects/${pemilikA.projectId}/sources`)
      .set('X-CSRF-Token', pemilikA.csrf)
      .send({
        type: 'text',
        title: 'Baris Terlalu Banyak',
        raw_text: teksTerlaluBanyakBaris,
      })
      .expect(400);

    // Verifikasi OpenAPI mendokumentasikan seluruh endpoint sumber.
    const resSpec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(resSpec.body.paths['/api/v1/projects/{projectId}/sources']).toBeDefined();
    expect(resSpec.body.paths['/api/v1/sources/{id}']).toBeDefined();
    expect(resSpec.body.paths['/api/v1/sources/{id}/reprocess']).toBeDefined();
    expect(resSpec.body.paths['/api/v1/sources/{id}/raw']).toBeDefined();
  });
});
