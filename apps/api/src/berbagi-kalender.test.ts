import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DAFTAR_ALIAS_KUCING } from '@notula/shared';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';
import { jalankanSweepSessions } from './modul/antrean/pekerja-ekstraksi.js';

describe('Integrasi Kalender, Pencarian FTS5, Usulan Gabung AC-05, & Berbagi Tamu AC-06', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];
  let worker: ReturnType<typeof buatAplikasi>['worker'];

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-t6-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3995',
      DATABASE_PATH: path.join(folderSementara, 'uji-t6.db'),
      SESSION_SECRET: 'rahasia-uji-t6-notula-minimal-32-karakter',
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
      .send({ name: 'Pemilik T6', email, password: 'SandiAman123!' })
      .expect(201);

    const csrfRes = await agen.get('/api/v1/csrf-token').expect(200);
    const csrf = (csrfRes.body as { csrfToken: string }).csrfToken;

    const proyekRes = await agen
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrf)
      .send({
        name: namaProyek,
        focus_summary: 'Mengelola tugas lintas sumber dan berbagi tamu.',
      })
      .expect(201);

    return {
      agen,
      csrf,
      projectId: (proyekRes.body as { project: { id: string } }).project.id,
    };
  }

  it('menghasilkan usulan gabung lintas sumber di item_proposals tanpa auto-merge meski sim >= 0.90 (AC-05)', async () => {
    const { agen, csrf, projectId } = await daftarDanBuatProyek(
      'ac05-pemilik@notula.local',
      'Proyek Usulan Gabung',
    );

    await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Sumber Pertama',
        occurred_at: '2026-12-14T09:00:00.000Z',
        raw_text: '14/12/26 09.00 - Raka: Tolong Dina kirim laporan akhir ke dosen besok.',
      })
      .expect(201);
    await worker.tick();

    const draf1 = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=draft`)
      .expect(200);
    expect(draf1.body.items.length).toBeGreaterThanOrEqual(1);
    const itemPertama = draf1.body.items[0] as { id: string; title: string };

    // Terima item pertama agar masuk Papan.
    await agen
      .patch(`/api/v1/items/${itemPertama.id}`)
      .set('X-CSRF-Token', csrf)
      .send({ review_state: 'confirmed', assignee_name: 'Dina' })
      .expect(200);

    // Sumber kedua dengan tugas yang sangat mirip (sim >= 0.90).
    await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Sumber Kedua',
        occurred_at: '2026-12-14T10:00:00.000Z',
        raw_text: '14/12/26 10.00 - Budi: Tolong Dina kirim laporan akhir ke dosen besok ya.',
      })
      .expect(201);
    await worker.tick();

    // Tidak pernah auto-merge: draf kedua tetap berstatus draft dan ada proposal merge pending.
    const draf2 = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=draft`)
      .expect(200);
    expect(draf2.body.items.length).toBeGreaterThanOrEqual(1);

    const proposals = await agen
      .get(`/api/v1/projects/${projectId}/proposals?status=pending`)
      .expect(200);
    const usulanGabung = (
      proposals.body.proposals as Array<{
        id: string;
        proposal_type: string;
        target_item_id: string;
      }>
    ).find((p) => p.proposal_type === 'merge' && p.target_item_id === itemPertama.id);
    expect(usulanGabung).toBeDefined();

    // Setelah disetujui manusia, draf tergabung ke itemPertama.
    await agen
      .post(`/api/v1/proposals/${usulanGabung!.id}/accept`)
      .set('X-CSRF-Token', csrf)
      .send({})
      .expect(200);

    const detailInduk = await agen.get(`/api/v1/items/${itemPertama.id}`).expect(200);
    expect(detailInduk.body.merged_children).toHaveLength(1);
    expect(detailInduk.body.mentions).toHaveLength(2);
  });

  it('menjalankan keamanan lengkap berbagi tamu (AC-06), redaksi PII, cache ETag, kalender, & pencabutan/arsip', async () => {
    const { agen, csrf, projectId } = await daftarDanBuatProyek(
      'ac06-pemilik@notula.local',
      'Proyek Berbagi Tamu',
    );

    // Orang di proyek lain agar teruji isolasi people proyek.
    await agen
      .post('/api/v1/people')
      .set('X-CSRF-Token', csrf)
      .send({ display_name: 'Orang Proyek Luar', aliases: [] })
      .expect(201);

    const sumberRes = await agen
      .post(`/api/v1/projects/${projectId}/sources`)
      .set('X-CSRF-Token', csrf)
      .send({
        type: 'text',
        title: 'Rapat Dengan Nomor & Email',
        occurred_at: '2026-12-14T09:00:00.000Z',
        raw_text:
          '14/12/26 09.00 - +62 812-3456-7890: Tolong Dina kirim invoice ke keuangan@contoh.id besok jam 10.',
      })
      .expect(201);
    const sourceId = sumberRes.body.source.id as string;
    await worker.tick();

    const drafList = await agen
      .get(`/api/v1/items?project_id=${projectId}&review_state=draft`)
      .expect(200);
    const itemKonfirmasiId = drafList.body.items[0].id as string;

    await agen
      .patch(`/api/v1/items/${itemKonfirmasiId}`)
      .set('X-CSRF-Token', csrf)
      .send({ review_state: 'confirmed', assignee_name: 'Dina' })
      .expect(200);

    // Buat item draft tambahan yang tidak boleh disentuh tamu.
    const drafTetap = await agen
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrf)
      .send({
        project_id: projectId,
        kind: 'task',
        title: 'Draf rahasia belum diterima',
        review_state: 'draft',
      })
      .expect(201);
    const draftItemId = drafTetap.body.item.id as string;

    // Kalender Universal dan pencarian FTS5 (Ctrl K) menemukan item terkonfirmasi.
    const kalRes = await agen.get(`/api/v1/calendar?project_id=${projectId}`).expect(200);
    expect(kalRes.body.events.length).toBeGreaterThanOrEqual(1);
    expect(kalRes.headers.etag).toBeDefined();

    const cariRes = await agen.get('/api/v1/search?q=invoice').expect(200);
    expect(cariRes.body.items.length).toBeGreaterThanOrEqual(1);

    // Buat tautan berbagi tingkat sumber (Viewer dulu).
    const buatShare = await agen
      .post('/api/v1/shares')
      .set('X-CSRF-Token', csrf)
      .send({
        target_type: 'source',
        target_id: sourceId,
        permission: 'view',
        include_raw_text: false,
      })
      .expect(201);

    const shareId = buatShare.body.share.id as string;
    const tokenTamu = buatShare.body.token as string;
    expect(tokenTamu.length).toBeGreaterThanOrEqual(32);

    // Tamu membuka tautan tanpa login (reuse cookie di panggilan kedua).
    const agenTamu = request.agent(app);
    const resTamu1 = await agenTamu.get(`/api/v1/shared/${tokenTamu}`).expect(200);
    expect(DAFTAR_ALIAS_KUCING).toContain(resTamu1.body.guest_alias);
    expect(resTamu1.body.source.raw_text).toBeUndefined();
    expect(resTamu1.body.items).toHaveLength(1);
    expect(resTamu1.body.items[0].mentions[0].quote).toContain('[email disamarkan]');
    expect(
      (resTamu1.body.people as Array<{ display_name: string }>).some(
        (p) => p.display_name === 'Orang Proyek Luar',
      ),
    ).toBe(false);

    // Reuse cookie mempertahankan alias yang sama + ETag 304.
    const resTamu2 = await agenTamu.get(`/api/v1/shared/${tokenTamu}`).expect(200);
    expect(resTamu2.body.guest_alias).toBe(resTamu1.body.guest_alias);
    await agenTamu
      .get(`/api/v1/shared/${tokenTamu}`)
      .set('If-None-Match', resTamu2.headers.etag as string)
      .expect(304);

    // Viewer mencoba PATCH -> ditolak 403.
    await agenTamu
      .patch(`/api/v1/shared/${tokenTamu}/items/${itemKonfirmasiId}`)
      .send({ work_state: 'done' })
      .expect(403);

    // Ubah izin menjadi Editor.
    await agen
      .patch(`/api/v1/shares/${shareId}`)
      .set('X-CSRF-Token', csrf)
      .send({ permission: 'edit' })
      .expect(200);

    // Editor mencoba menyuntik field terlarang -> ditolak 400.
    await agenTamu
      .patch(`/api/v1/shared/${tokenTamu}/items/${itemKonfirmasiId}`)
      .send({ review_state: 'rejected' })
      .expect(400);

    // Editor mencoba menyunting item draft -> ditolak 404.
    await agenTamu
      .patch(`/api/v1/shared/${tokenTamu}/items/${draftItemId}`)
      .send({ work_state: 'done' })
      .expect(404);

    // Editor menyunting work_state item confirmed -> sukses & alias kucing tercatat di item_events.
    await agenTamu
      .patch(`/api/v1/shared/${tokenTamu}/items/${itemKonfirmasiId}`)
      .send({ work_state: 'doing' })
      .expect(200);

    const detailItem = await agen.get(`/api/v1/items/${itemKonfirmasiId}`).expect(200);
    expect(
      (detailItem.body.events as Array<{ actor_label: string }>).some(
        (e) => e.actor_label === resTamu1.body.guest_alias,
      ),
    ).toBe(true);

    // Cabut tautan meski cache hangat -> langsung 404.
    await agen.delete(`/api/v1/shares/${shareId}`).set('X-CSRF-Token', csrf).expect(204);
    await agenTamu.get(`/api/v1/shared/${tokenTamu}`).expect(404);

    // Tautan proyek aktif langsung 404 saat proyek diarsipkan.
    const shareProyek = await agen
      .post('/api/v1/shares')
      .set('X-CSRF-Token', csrf)
      .send({ target_type: 'project', target_id: projectId, permission: 'view' })
      .expect(201);
    await agen.get(`/api/v1/shared/${shareProyek.body.token}`).expect(200);
    await agen.delete(`/api/v1/projects/${projectId}`).set('X-CSRF-Token', csrf).expect(204);
    await agen.get(`/api/v1/shared/${shareProyek.body.token}`).expect(404);

    // Sweep sessions membersihkan guest_sessions kedaluwarsa.
    const masaDepan = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    expect(jalankanSweepSessions(koneksiDb, masaDepan)).toBeGreaterThan(0);

    // Verifikasi OpenAPI mendokumentasikan semua endpoint T6.
    const spec = await request(app).get('/api/v1/openapi.json').expect(200);
    expect(spec.body.paths['/api/v1/calendar']).toBeDefined();
    expect(spec.body.paths['/api/v1/search']).toBeDefined();
    expect(spec.body.paths['/api/v1/shares']).toBeDefined();
    expect(spec.body.paths['/api/v1/shared/{token}']).toBeDefined();
    expect(spec.body.paths['/api/v1/shared/{token}/items/{itemId}']).toBeDefined();
  });
});
