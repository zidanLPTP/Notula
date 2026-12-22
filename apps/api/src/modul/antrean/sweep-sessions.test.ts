import crypto from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { authTokens, users } from '../../db/schema.js';
import { siapkanDbUji, type KonteksDbUji } from '../../test-db.helper.js';
import { jalankanSweepSessions } from './pekerja-ekstraksi.js';

describe('jalankanSweepSessions membersihkan auth_tokens kedaluwarsa', () => {
  let ctxDb: KonteksDbUji;

  beforeAll(async () => {
    ctxDb = await siapkanDbUji();
  });

  afterAll(async () => {
    await ctxDb?.bersihkan();
  });

  it('menghapus token kedaluwarsa dan token terpakai > 7 hari sambil menjaga token aktif', async () => {
    const sekarang = Date.now();
    const sekarangIso = new Date(sekarang).toISOString();
    const userId = crypto.randomUUID();

    await ctxDb.koneksiDb.db.insert(users).values({
      id: userId,
      email: 'sweep-token@contoh.id',
      password_hash: 'hash-dummy-uji',
      name: 'Uji Sweep',
      tz: 'Asia/Jakarta',
      created_at: sekarangIso,
    });

    await ctxDb.koneksiDb.db.insert(authTokens).values([
      {
        id: 'tok-aktif',
        user_id: userId,
        type: 'verify_email',
        token_hash: 'hash-aktif',
        expires_at: new Date(sekarang + 3_600_000).toISOString(),
        used_at: null,
        created_at: sekarangIso,
      },
      {
        id: 'tok-expired',
        user_id: userId,
        type: 'reset_password',
        token_hash: 'hash-expired',
        expires_at: new Date(sekarang - 60_000).toISOString(),
        used_at: null,
        created_at: new Date(sekarang - 3_600_000).toISOString(),
      },
      {
        id: 'tok-used-baru',
        user_id: userId,
        type: 'verify_email',
        token_hash: 'hash-used-baru',
        expires_at: new Date(sekarang + 86_400_000).toISOString(),
        used_at: new Date(sekarang - 60_000).toISOString(),
        created_at: new Date(sekarang - 120_000).toISOString(),
      },
      {
        id: 'tok-used-lama',
        user_id: userId,
        type: 'reset_password',
        token_hash: 'hash-used-lama',
        expires_at: new Date(sekarang + 86_400_000).toISOString(),
        used_at: new Date(sekarang - 8 * 86_400_000).toISOString(),
        created_at: new Date(sekarang - 9 * 86_400_000).toISOString(),
      },
    ]);

    const jumlahDihapus = await jalankanSweepSessions(ctxDb.koneksiDb, sekarangIso);
    expect(jumlahDihapus).toBe(2);

    const tersisa = await ctxDb.koneksiDb.db.select({ id: authTokens.id }).from(authTokens);
    const idTersisa = new Set(tersisa.map((r) => r.id));
    expect(idTersisa.size).toBe(2);
    expect(idTersisa.has('tok-aktif')).toBe(true);
    expect(idTersisa.has('tok-used-baru')).toBe(true);
  });
});
