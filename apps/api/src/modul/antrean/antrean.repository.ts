import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import type pg from 'pg';
import type { BasisDataNotula } from '../../db/client.js';
import { bacaJsonKolom } from '../../db/json-kolom.js';
import { jobs } from '../../db/schema.js';

export type TipeJob = 'extract_source' | 'sweep_retention' | 'sweep_sessions';
export type StatusJob = 'pending' | 'running' | 'done' | 'failed';

export interface BarisJob {
  id: string;
  type: TipeJob;
  payload: Record<string, unknown>;
  status: StatusJob;
  attempts: number;
  run_at: string;
  last_error: string | null;
}

export class AntreanRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly pool: pg.Pool,
  ) {}

  async antrekanJob(
    type: TipeJob,
    payload: Record<string, unknown>,
    runAtIso: string = new Date().toISOString(),
  ): Promise<string> {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await this.db.insert(jobs).values({
      id,
      type,
      payload,
      status: 'pending',
      attempts: 0,
      run_at: runAtIso,
      last_error: null,
      created_at: now,
      updated_at: now,
    });
    return id;
  }

  async pulihkanJobBerjalanSaatStartup(): Promise<number> {
    const now = new Date().toISOString();
    const res = await this.pool.query(
      "UPDATE jobs SET status = 'pending', updated_at = $1 WHERE status = 'running'",
      [now],
    );
    return res.rowCount ?? 0;
  }

  /**
   * Mengambil 1 job siap secara atomik menggunakan SELECT ... FOR UPDATE SKIP LOCKED
   * agar aman dari race condition antar-worker.
   */
  async ambilJobBerikutnya(sekarangIso: string = new Date().toISOString()): Promise<BarisJob | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const pilih = await client.query<{
        id: string;
        type: string;
        payload: unknown;
        attempts: number;
        run_at: Date | string;
        last_error: string | null;
      }>(
        `SELECT id, type, payload, attempts, run_at, last_error
         FROM jobs
         WHERE status = 'pending' AND run_at <= $1
         ORDER BY run_at ASC, created_at ASC
         FOR UPDATE SKIP LOCKED
         LIMIT 1`,
        [sekarangIso],
      );

      const kandidat = pilih.rows[0];
      if (!kandidat) {
        await client.query('COMMIT');
        return null;
      }

      const sekarangUpdate = new Date().toISOString();
      await client.query(
        "UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = $1 WHERE id = $2",
        [sekarangUpdate, kandidat.id],
      );
      await client.query('COMMIT');

      const runAtStr =
        kandidat.run_at instanceof Date ? kandidat.run_at.toISOString() : String(kandidat.run_at);

      return {
        id: kandidat.id,
        type: kandidat.type as TipeJob,
        payload: bacaJsonKolom<Record<string, unknown>>(kandidat.payload, {}),
        status: 'running',
        attempts: kandidat.attempts + 1,
        run_at: runAtStr,
        last_error: kandidat.last_error,
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw err;
    } finally {
      client.release();
    }
  }

  async tandaiSelesai(jobId: string): Promise<void> {
    await this.db
      .update(jobs)
      .set({
        status: 'done',
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId));
  }

  async tandaiGagalDenganRetry(
    jobId: string,
    pesanGalat: string,
    attemptsSaatIni: number,
  ): Promise<void> {
    const nowMs = Date.now();
    const maksPercobaan = 3;
    const sekarangIso = new Date(nowMs).toISOString();
    if (attemptsSaatIni >= maksPercobaan) {
      await this.db
        .update(jobs)
        .set({
          status: 'failed',
          last_error: pesanGalat.slice(0, 500),
          updated_at: sekarangIso,
        })
        .where(eq(jobs.id, jobId));
      return;
    }

    const jedaMs = attemptsSaatIni === 1 ? 10_000 : 30_000;
    const runAtBaru = new Date(nowMs + jedaMs).toISOString();
    await this.db
      .update(jobs)
      .set({
        status: 'pending',
        run_at: runAtBaru,
        last_error: pesanGalat.slice(0, 500),
        updated_at: sekarangIso,
      })
      .where(eq(jobs.id, jobId));
  }
}
