import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { siapkanDbUji, type KonteksDbUji } from './test-db.helper.js';

describe('Isolasi anggota per proyek dan normalisasi @mention', () => {
  let ctxDb: KonteksDbUji;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(async () => {
    ctxDb = await siapkanDbUji({
      PORT: '3998',
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      LOG_LEVEL: 'silent',
    });
    app = buatAplikasi(ctxDb.koneksiDb, ctxDb.env).app;
  });

  afterAll(async () => {
    await ctxDb.bersihkan();
  });

  async function ambilCsrf(agen: ReturnType<typeof request.agent>) {
    const res = await agen.get('/api/v1/csrf-token').expect(200);
    return (res.body as { csrfToken: string }).csrfToken;
  }

  it('mengisolasi people antar proyek, menolak/menggabungkan duplikat @dito vs Dito, dan menjaga kepemilikan proyek', async () => {
    const agenA = request.agent(app);
    await agenA
      .post('/api/v1/auth/register')
      .send({ name: 'Zidan', email: 'zidan-orang@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfA = await ambilCsrf(agenA);

    const proyekARes = await agenA
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrfA)
      .send({ name: 'Laporan KP', focus_summary: 'Bimbingan', color: 'laut' })
      .expect(201);
    const proyekAId = proyekARes.body.project.id as string;

    const proyekBRes = await agenA
      .post('/api/v1/projects')
      .set('X-CSRF-Token', csrfA)
      .send({ name: 'Proyek B', focus_summary: 'Membahas modul proyek kedua', color: 'batu' })
      .expect(201);
    const proyekBId = proyekBRes.body.project.id as string;

    // Tambah Dito di Proyek A dan pastikan tidak muncul di Proyek B.
    const tambahDitoA = await agenA
      .post(`/api/v1/projects/${proyekAId}/people`)
      .set('X-CSRF-Token', csrfA)
      .send({ display_name: 'Dito', aliases: ['Mas Dito'] })
      .expect(201);
    const ditoAId = tambahDitoA.body.person.id as string;

    const daftarB = await agenA.get(`/api/v1/projects/${proyekBId}/people`).expect(200);
    expect(daftarB.body.people).toHaveLength(0);

    // Proyek B boleh punya anggota bernama Dito sendiri secara terpisah.
    await agenA
      .post(`/api/v1/projects/${proyekBId}/people`)
      .set('X-CSRF-Token', csrfA)
      .send({ display_name: 'Dito', aliases: [] })
      .expect(201);

    // Tambah manual @dito di Proyek A ditolak sebagai duplikat (409).
    await agenA
      .post(`/api/v1/projects/${proyekAId}/people`)
      .set('X-CSRF-Token', csrfA)
      .send({ display_name: '@dito', aliases: [] })
      .expect(409);

    // Buat item dengan assignee_name '@dito' di Proyek A -> terhubung ke Dito yang sama, bukan baris baru.
    const itemRes = await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyekAId,
        kind: 'task',
        title: 'Revisi bab 2 dari @dito',
        assignee_name: '@dito',
        review_state: 'confirmed',
      })
      .expect(201);
    expect(itemRes.body.item.assignee_person_id).toBe(ditoAId);

    const daftarA = await agenA.get(`/api/v1/projects/${proyekAId}/people`).expect(200);
    expect(daftarA.body.people).toHaveLength(1);

    // Pemilik workspace lain tidak boleh mengakses/mengubah/menghapus anggota Proyek A.
    const agenLain = request.agent(app);
    await agenLain
      .post('/api/v1/auth/register')
      .send({ name: 'Bima', email: 'bima-orang@contoh.id', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfLain = await ambilCsrf(agenLain);

    await agenLain.get(`/api/v1/projects/${proyekAId}/people`).expect(404);
    await agenLain
      .post(`/api/v1/projects/${proyekAId}/people`)
      .set('X-CSRF-Token', csrfLain)
      .send({ display_name: 'Penyusup', aliases: [] })
      .expect(404);
    await agenLain
      .patch(`/api/v1/projects/${proyekAId}/people/${ditoAId}`)
      .set('X-CSRF-Token', csrfLain)
      .send({ display_name: 'Diubah' })
      .expect(404);
    await agenLain
      .delete(`/api/v1/projects/${proyekAId}/people/${ditoAId}`)
      .set('X-CSRF-Token', csrfLain)
      .expect(404);
  });
});
