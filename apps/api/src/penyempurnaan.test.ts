import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buatAplikasi } from './app.js';
import { muatKonfigurasi } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';

describe('Penyempurnaan Fungsional: Bukti Item Manual Anti-IDOR & Gabung Atomik', () => {
  let folderSementara: string;
  let koneksiDb: KoneksiBasisData;
  let app: ReturnType<typeof buatAplikasi>['app'];

  beforeAll(() => {
    folderSementara = fs.mkdtempSync(path.join(os.tmpdir(), 'notula-polish-uji-'));
    const env = muatKonfigurasi({
      NODE_ENV: 'test',
      PORT: '3992',
      DATABASE_PATH: path.join(folderSementara, 'polish.db'),
      SESSION_SECRET: 'rahasia-uji-supertest-notula-minimal-32-karakter',
      ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      WORKER_ENABLED: 'false',
      LOG_LEVEL: 'silent',
      API_DOCS_ENABLED: 'false',
    });
    koneksiDb = bukaBasisData(env.DATABASE_PATH);
    app = buatAplikasi(koneksiDb, env).app;
  });

  afterAll(() => {
    koneksiDb.tutup();
    fs.rmSync(folderSementara, { recursive: true, force: true });
  });

  it('memvalidasi bukti kutipan manual anti-IDOR, memotong quote > 200 karakter, dan menjalankan merge atomik dengan overrides', async () => {
    const agenA = request.agent(app);
    await agenA
      .post('/api/v1/auth/register')
      .send({ name: 'Zidan', email: 'zidan-polish@notula.local', password: 'PasswordKuat123!' })
      .expect(201);
    const csrfA = ((await agenA.get('/api/v1/csrf-token').expect(200)).body as { csrfToken: string })
      .csrfToken;

    const proyek1Id = (
      await agenA
        .post('/api/v1/projects')
        .set('X-CSRF-Token', csrfA)
        .send({ name: 'Proyek Utama', focus_summary: 'Uji item manual dan merge', color: 'laut' })
        .expect(201)
    ).body.project.id as string;

    const proyek2Id = (
      await agenA
        .post('/api/v1/projects')
        .set('X-CSRF-Token', csrfA)
        .send({ name: 'Proyek Lain', focus_summary: 'Uji isolasi IDOR', color: 'batu' })
        .expect(201)
    ).body.project.id as string;

    const resSumber1 = await agenA
      .post(`/api/v1/projects/${proyek1Id}/sources`)
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'text',
        title: 'Diskusi Pagi',
        raw_text: 'Dina: Tolong rapikan lampiran proposal sebelum besok sore ya.',
      })
      .expect(201);

    const sumber1Id = resSumber1.body.source.id as string;
    const detailSumber1 = await agenA.get(`/api/v1/sources/${sumber1Id}`).expect(200);
    const seg1Id = detailSumber1.body.segments[0].id as string;

    const resSumber2 = await agenA
      .post(`/api/v1/projects/${proyek2Id}/sources`)
      .set('X-CSRF-Token', csrfA)
      .send({
        type: 'text',
        title: 'Sumber Proyek 2',
        raw_text: 'Budi: Cek anggaran proyek kedua.',
      })
      .expect(201);
    const sumber2Id = resSumber2.body.source.id as string;
    const detailSumber2 = await agenA.get(`/api/v1/sources/${sumber2Id}`).expect(200);
    const seg2Id = detailSumber2.body.segments[0].id as string;

    // 1. Tolak segment_id tanpa source_id (.refine).
    await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyek1Id,
        kind: 'task',
        title: 'Tanpa sumber',
        segment_id: seg1Id,
      })
      .expect(400);

    // 2. Tolak IDOR: source_id milik proyek lain.
    await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyek1Id,
        kind: 'task',
        title: 'Coba lintas proyek',
        source_id: sumber2Id,
        segment_id: seg2Id,
        quote: 'Cek anggaran',
      })
      .expect(404);

    // 3. Tolak segment_id yang tidak cocok dengan source_id.
    await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyek1Id,
        kind: 'task',
        title: 'Coba lintas segmen',
        source_id: sumber1Id,
        segment_id: seg2Id,
        quote: 'Cek anggaran',
      })
      .expect(400);

    // 4. Sukses buat item manual berbukti dengan quote > 200 karakter terpotong aman & status confirmed.
    const kutipanPanjang = 'A'.repeat(260);
    const resItemManual = await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyek1Id,
        kind: 'task',
        title: 'Rapikan lampiran proposal',
        source_id: sumber1Id,
        segment_id: seg1Id,
        quote: kutipanPanjang,
      })
      .expect(201);

    expect(resItemManual.body.item.review_state).toBe('confirmed');
    expect(resItemManual.body.mentions).toHaveLength(1);
    expect(resItemManual.body.mentions[0].quote).toHaveLength(200);
    expect(resItemManual.body.mentions[0].segment_idx).toBe(1);
    expect(resItemManual.body.events[0].type).toBe('created');

    // 5. Uji penggabungan atomik POST /api/v1/items/:id/merge dengan overrides.
    const itemTargetId = resItemManual.body.item.id as string;
    const itemBaru = await agenA
      .post('/api/v1/items')
      .set('X-CSRF-Token', csrfA)
      .send({
        project_id: proyek1Id,
        kind: 'task',
        title: 'Rapikan lampiran proposal final',
        due_at: '2026-12-25T17:00:00.000Z',
      })
      .expect(201);
    const itemBaruId = itemBaru.body.item.id as string;

    const resMerge = await agenA
      .post(`/api/v1/items/${itemBaruId}/merge`)
      .set('X-CSRF-Token', csrfA)
      .send({
        target_item_id: itemTargetId,
        overrides: {
          title: 'Rapikan lampiran proposal final',
          due_at: '2026-12-25T17:00:00.000Z',
        },
      })
      .expect(200);

    expect(resMerge.body.item.title).toBe('Rapikan lampiran proposal final');
    expect(resMerge.body.item.due_at).toBe('2026-12-25T17:00:00.000Z');
    const eventGabung = (resMerge.body.events as Array<{ type: string; payload: { previous?: { title?: string } } }>).find(
      (e) => e.type === 'merged',
    );
    expect(eventGabung?.payload?.previous?.title).toBe('Rapikan lampiran proposal');
  });
});
