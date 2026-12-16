import crypto from 'node:crypto';
import { and, asc, eq, lte } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import type { BasisDataNotula } from '../../db/client.js';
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
    private readonly sqlite: Database.Database,
  ) {}

  antrekanJob(
    type: TipeJob,
    payload: Record<string, unknown>,
    runAtIso: string = new Date().toISOString(),
  ): string {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    this.db
      .insert(jobs)
      .values({
        id,
        type,
        payload: JSON.stringify(payload),
        status: 'pending',
        attempts: 0,
        run_at: runAtIso,
        last_error: null,
        created_at: now,
        updated_at: now,
      })
      .run();
    return id;
  }

  pulihkanJobBerjalanSaatStartup(): number {
    const now = new Date().toISOString();
    const res = this.sqlite
      .prepare("UPDATE jobs SET status = 'pending', updated_at = ? WHERE status = 'running'")
      .run(now);
    return res.changes;
  }

  ambilJobBerikutnya(sekarangIso: string = new Date().toISOString()): BarisJob | null {
    const transaksi = this.sqlite.transaction((): BarisJob | null => {
      const kandidat = this.db
        .select()
        .from(jobs)
        .where(and(eq(jobs.status, 'pending'), lte(jobs.run_at, sekarangIso)))
        .orderBy(asc(jobs.run_at), asc(jobs.created_at))
        .limit(1)
        .get();

      if (!kandidat) return null;

      const updated = this.sqlite
        .prepare(
          "UPDATE jobs SET status = 'running', attempts = attempts + 1, updated_at = ? WHERE id = ? AND status = 'pending'",
        )
        .run(sekarangIso, kandidat.id);

      if (updated.changes === 0) return null;

      let parsedPayload: Record<string, unknown> = {};
      try {
        parsedPayload = JSON.parse(kandidat.payload) as Record<string, unknown>;
      } catch {
        parsedPayload = {};
      }

      return {
        id: kandidat.id,
        type: kandidat.type as TipeJob,
        payload: parsedPayload,
        status: 'running',
        attempts: kandidat.attempts + 1,
        run_at: kandidat.run_at,
        last_error: kandidat.last_error,
      };
    });

    return transaksi();
  }

  tandaiSelesai(jobId: string): void {
    this.db
      .update(jobs)
      .set({
        status: 'done',
        last_error: null,
        updated_at: new Date().toISOString(),
      })
      .where(eq(jobs.id, jobId))
      .run();
  }

  tandaiGagalDenganRetry(jobId: string, pesanGalat: string, attemptsSaatIni: number): void {
    const nowMs = Date.now();
    const maksPercobaan = 3;
    const sekarangIso = new Date(nowMs).toISOString();
    if (attemptsSaatIni >= maksPercobaan) {
      this.db
        .update(jobs)
        .set({
          status: 'failed',
          last_error: pesanGalat.slice(0, 500),
          updated_at: sekarangIso,
        })
        .where(eq(jobs.id, jobId))
        .run();
      return;
    }

    const jedaMs = attemptsSaatIni === 1 ? 10_000 : 30_000;
    const runAtBaru = new Date(nowMs + jedaMs).toISOString();
    this.db
      .update(jobs)
      .set({
        status: 'pending',
        run_at: runAtBaru,
        last_error: pesanGalat.slice(0, 500),
        updated_at: sekarangIso,
      })
      .where(eq(jobs.id, jobId))
      .run();
  }
}
