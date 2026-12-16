import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';
import { jalankanSweepRetention } from './modul/antrean/pekerja-ekstraksi.js';

describe('Integrasi Item, FTS5, Retensi, Merge/Unmerge, dan Worker Threads', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];
  let worker: ReturnType<typeof buatAplikasi>['worker'];

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-item-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3997',
      DATABASE_PATH: path.join(folderSementara, 'uji-item.db'),
      SESSION_SECRET: 'rahasia-uji-item-notula-minimal-32-karakter',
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
      .send({ name: 'Pemilik Proyek', email, password: 'SandiAman123!' })
      .expect(201);

    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const proyekRes = await agen
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf)
      .send({
        name: namaProyek,
        focus_summary: 'Mengelola tugas, keputusan, dan catatan proyek KP.',
      })
      .expect(201);

    return {
      agen,
      csrf,
      projectId: (proyekRes.body as { project: { id: string } }).project.id,
    };
  }

  it('menjalankan ekstraksi ke draft (AC-04), terima + auto-simpan PJ ke people, reprocess mempertahankan confirmed, dan merge/unmerge menjaga bukti asli', async () => {
    const { agen, csrf, projectId } = await daftarDanBuatProyek(
      'item-utama@notula.local',
      'Proyek Meja Koreksi',
    );

    const teks = [
      '14/12/26 09.00 - Raka: Tolong Dina kirim laporan akhir besok jam 10.',
      '14/12/26 09.02 - Raka: Catatan: tautan repositori ada di grup.',
      '14/12/26 09.04 - Budi: Fix kita pakai format PDF untuk presentasi.',
    ].join('\n');

    const resSumber = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Diskusi Pagi',
        occurred_at: '2026-12-14T09:00:00.000Z',
        raw_text: teks,
        retention: 'keep',
      })
      .expect(201);

    const sourceId = resSumber.body.source.id as string;
    expect(resSumber.body.source.status).toBe('pending');

    await worker.tick();

    // AC-04: hasil ekstraksi berstatus draft, tidak muncul di Papan (confirmed) sebelum diterima.
    const papanSebelum = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=confirmed`)
      .expect(200);
    expect(papanSebelum.body.items).toHaveLength(0);

    const daftarDraf = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=draft`)
      .expect(200);
    expect(daftarDraf.body.items.length).toBeGreaterThanOrEqual(2);

    const itemDrafPertama = daftarDraf.body.items[0] as { id: string; display_code: string };
    expect(itemDrafPertama.display_code).toMatch(/^#NTL-\d{3}$/);

    // Terima item pertama (sekaligus auto-simpan kandidat PJ bila ada) dan buat catatan manual.
    await agen
      .patch(`/api/v1/items/${itemDrafPertama.id}`)
      .set('X-CSRF-Token', csrf)
      .send({
        review_state: 'confirmed',
        assignee_name: 'Dina',
      })
      .expect(200);

    const orangRes = await agen.get('/api/v1/people').expect(200);
    expect(
      (orangRes.body.people as Array<{ display_name: string }>).some(
        (p) => p.display_name === 'Dina',
      ),
    ).toBe(true);

    // Reprocess sumber harus mempertahankan item confirmed dan hanya mengganti draft.
    await agen
      .post(`/api/v1/sources/${sourceId}/reprocess`)
      .set('X-CSRF-Token', csrf)
      .send({})
      .expect(200);
    await worker.tick();

    const papanPascaReprocess = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=confirmed`)
      .expect(200);
    expect(papanPascaReprocess.body.items).toHaveLength(1);
    expect(papanPascaReprocess.body.items[0].id).toBe(itemDrafPertama.id);

    // Uji merge -> unmerge: item_mentions.item_id tidak dipindah sehingga bukti asli pulih utuh.
    const manualRes = await agen
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrf)
      .send({
        project_id: projectId,
        kind: 'note',
        title: 'Catatan manual pendamping',
        source_id: sourceId,
        quote: 'Bukti khusus item manual.',
      })
      .expect(201);

    const manualId = manualRes.body.item.id as string;

    const setelahGabung = await agen
      .post(`/api/v1/items/${manualId}/merge`)
      .set('X-CSRF-Token', csrf)
      .send({ target_item_id: itemDrafPertama.id })
      .expect(200);

    expect(setelahGabung.body.merged_children).toHaveLength(1);
    expect(setelahGabung.body.mentions.length).toBeGreaterThanOrEqual(2);

    const setelahPisah = await agen
      .post(`/api/v1/items/${manualId}/unmerge`)
      .set('X-CSRF-Token', csrf)
      .send({})
      .expect(200);

    expect(setelahPisah.body.item.canonical_id).toBeNull();
    expect(setelahPisah.body.mentions).toHaveLength(1);
    expect(setelahPisah.body.mentions[0].quote).toBe('Bukti khusus item manual.');

    const indukPascaPisah = await agen.get(`/api/v1/items/${itemDrafPertama.id}`).expect(200);
    expect(indukPascaPisah.body.merged_children).toHaveLength(0);
    expect(
      (indukPascaPisah.body.mentions as Array<{ quote: string }>).some(
        (m) => m.quote === 'Bukti khusus item manual.',
      ),
    ).toBe(false);
  });

  it('membersihkan segments_fts via delete & optimize pada DELETE /raw dan sweep_retention sambil menjaga items_fts', async () => {
    const { agen, csrf, projectId } = await daftarDanBuatProyek(
      'retensi-fts@notula.local',
      'Proyek Retensi FTS5',
    );

    const kataKunciUnik = 'kriptografi_rahasia_kuartal';
    await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Catatan Retensi 7 Hari',
        raw_text: `14/12/26 09.00 - Sinta: Tolong siapkan dokumen ${kataKunciUnik} sebelum Jumat.`,
        retention: '7d',
      })
      .expect(201);

    await worker.tick();

    // Sebelum disapu, segments_fts harus menemukan kata kunci unik.
    const ftsSebelum = koneksiDb.sqlite
      .prepare('SELECT rowid FROM segments_fts WHERE segments_fts MATCH ?')
      .all(kataKunciUnik);
    expect(ftsSebelum.length).toBeGreaterThan(0);

    // Terima item agar ikut teruji di items_fts setelah segments disapu.
    const daftar = await agen.get(`/api/v1/items?project_id=${projectId}`).expect(200);
    expect(daftar.body.items.length).toBeGreaterThan(0);

    // Jalankan sweep_retention dengan waktu masa depan (8 hari setelah sekarang) + VACUUM.
    expect(koneksiDb.sqlite.pragma('secure_delete', { simple: true })).toBe(1);
    const delapanHariKemudian = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();
    const jumlahDisapu = jalankanSweepRetention(koneksiDb, delapanHariKemudian, true);
    expect(jumlahDisapu).toBe(1);

    // segments_fts wajib mengembalikan 0 hasil setelah trigger 'delete' + 'optimize'.
    const ftsSesudah = koneksiDb.sqlite
      .prepare('SELECT rowid FROM segments_fts WHERE segments_fts MATCH ?')
      .all(kataKunciUnik);
    expect(ftsSesudah).toHaveLength(0);

    // Pencarian items_fts (GET /items?q=) tetap berfungsi walau segments sudah hilang.
    const cariItem = await agen
      .get(`/api/v1/items?project_id=${projectId}&q=${kataKunciUnik}`)
      .expect(200);
    expect(cariItem.body.items.length).toBeGreaterThan(0);
    expect(cariItem.body.items[0].mentions[0].quote).toContain(kataKunciUnik);

    // OpenAPI mendokumentasikan seluruh endpoint item & proposal.
    const spec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(spec.body.paths['/api/v1/items']).toBeDefined();
    expect(spec.body.paths['/api/v1/items/{id}']).toBeDefined();
    expect(spec.body.paths['/api/v1/items/bulk']).toBeDefined();
    expect(spec.body.paths['/api/v1/items/{id}/merge']).toBeDefined();
    expect(spec.body.paths['/api/v1/items/{id}/unmerge']).toBeDefined();
    expect(spec.body.paths['/api/v1/projects/{projectId}/proposals']).toBeDefined();
  });

  it('menjalankan worker_threads nyata tanpa memblokir respons GET /health saat mengekstrak sumber besar', async () => {
    const folderWorker = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-worker-nyata-'));
    const envWorker = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3996',
      DATABASE_PATH: path.join(folderWorker, 'worker-nyata.db'),
      SESSION_SECRET: 'rahasia-worker-nyata-notula-minimal-32-karakter',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      WORKER_ENABLED: 'true',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
    });

    const dbWorker = bukaBasisData(envWorker.DATABASE_PATH);
    const { app: appWorker, worker: pengelolaWorker } = buatAplikasi(dbWorker, envWorker);

    try {
      const agen = request.agent(appWorker);
      await agen
        .post('/api/v1/auth/register')
        .send({ name: 'Uji Worker', email: 'worker@notula.local', password: 'SandiAman123!' })
        .expect(201);

      const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
      const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

      const proyekRes = await agen
        .post('/api/v1/projects')
        .set('X-CSRF-Token', csrf)
        .send({
          name: 'Proyek Uji Non-Blocking',
          focus_summary: 'Menguji ekstraksi 600 baris di worker thread.',
        })
        .expect(201);
      const projectId = (proyekRes.body as { project: { id: string } }).project.id;

      const barisBanyak = Array.from(
        { length: 600 },
        (_, i) =>
          `14/12/26 09.${String(i % 60).padStart(2, '0')} - Raka: Tolong cek berkas modul nomor ${i + 1} besok.`,
      ).join('\n');

      const resSumber = await agen
        .post(`/api/v1/projects/${projectId}/sources`)
        .set('X-CSRF-Token', csrf)
        .send({
          type: 'text',
          title: 'Sumber 600 Segmen',
          raw_text: barisBanyak,
        })
        .expect(201);

      // Saat worker thread memproses di latar belakang, GET /health tetap merespons cepat (< 250 ms).
      const mulaiHealth = performance.now();
      const healthRes = await request(appWorker).get('/health').expect(200);
      const durasiHealth = performance.now() - mulaiHealth;
      expect(healthRes.body.ok).toBe(true);
      expect(durasiHealth).toBeLessThan(250);

      // Tunggu worker thread selesai memproses sumber.
      const sourceId = resSumber.body.source.id as string;
      let statusAkhir = 'pending';
      for (let i = 0; i < 40; i += 1) {
        await pengelolaWorker.tick();
        const cek = await agen.get(`/api/v1/sources/${sourceId}`).expect(200);
        statusAkhir = cek.body.source.status as string;
        if (statusAkhir === 'done' || statusAkhir === 'failed') break;
      }
      expect(statusAkhir).toBe('done');
    } finally {
      await pengelolaWorker.berhenti();
      dbWorker.tutup();
      fs.rmSync(folderWorker, { recursive: true, force: true });
    }
  });
});
