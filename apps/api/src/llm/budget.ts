import crypto from 'node:crypto';
import { and, eq, like } from 'drizzle-orm';
import type { StatistikKuotaDto } from '@notula/shared';
import type { BasisDataNotula } from '../db/client.js';
import { aiSettings, llmUsage } from '../db/schema.js';

export const MAKS_PANGGILAN_PER_SUMBER = 20;

export function hitungEstimasiBiayaUsd(tokensIn: number, tokensOut: number): number {
  // Estimasi konservatif model ringan ($0.15 / 1M input, $0.60 / 1M output)
  return Number(((tokensIn * 0.15 + tokensOut * 0.6) / 1_000_000).toFixed(6));
}

export class BudgetLlmRepository {
  constructor(private readonly db: BasisDataNotula) {}

  private async pastikanBarisHariIni(
    workspaceId: string,
    day: string,
  ): Promise<typeof llmUsage.$inferSelect> {
    const [ada] = await this.db
      .select()
      .from(llmUsage)
      .where(and(eq(llmUsage.workspace_id, workspaceId), eq(llmUsage.day, day)))
      .limit(1);
    if (ada) return ada;

    const baru = {
      id: crypto.randomUUID(),
      workspace_id: workspaceId,
      day,
      calls: 0,
      tokens_in: 0,
      tokens_out: 0,
      cost_est_usd: 0,
      cache_hits: 0,
    };
    await this.db.insert(llmUsage).values(baru).onConflictDoNothing();
    const [terbaru] = await this.db
      .select()
      .from(llmUsage)
      .where(and(eq(llmUsage.workspace_id, workspaceId), eq(llmUsage.day, day)))
      .limit(1);
    return terbaru ?? baru;
  }

  async ambilStatistikBulan(
    workspaceId: string,
    bulanYm: string = new Date().toISOString().slice(0, 7),
  ): Promise<StatistikKuotaDto> {
    const [setting] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.workspace_id, workspaceId))
      .limit(1);

    const anggaran = setting?.monthly_budget_usd ?? 5;
    const rows = await this.db
      .select()
      .from(llmUsage)
      .where(and(eq(llmUsage.workspace_id, workspaceId), like(llmUsage.day, `${bulanYm}%`)));

    let calls = 0;
    let tokensIn = 0;
    let tokensOut = 0;
    let costEst = 0;
    let cacheHits = 0;

    for (const r of rows) {
      calls += r.calls;
      tokensIn += r.tokens_in;
      tokensOut += r.tokens_out;
      costEst += r.cost_est_usd;
      cacheHits += r.cache_hits;
    }

    const totalPermintaan = calls + cacheHits;
    return {
      month: bulanYm,
      calls,
      tokens_in: tokensIn,
      tokens_out: tokensOut,
      cost_est_usd: Number(costEst.toFixed(6)),
      monthly_budget_usd: anggaran,
      cache_hits: cacheHits,
      cache_hit_ratio: totalPermintaan > 0 ? Number((cacheHits / totalPermintaan).toFixed(4)) : 0,
      budget_reached: anggaran > 0 && costEst >= anggaran,
    };
  }

  async masihAdaKuota(workspaceId: string, bulanYm?: string): Promise<boolean> {
    const stat = await this.ambilStatistikBulan(workspaceId, bulanYm);
    return !stat.budget_reached;
  }

  async catatPanggilan(
    workspaceId: string,
    tokensIn: number,
    tokensOut: number,
    biayaUsd?: number,
    day: string = new Date().toISOString().slice(0, 10),
  ): Promise<void> {
    const baris = await this.pastikanBarisHariIni(workspaceId, day);
    const tambahanBiaya = biayaUsd ?? hitungEstimasiBiayaUsd(tokensIn, tokensOut);
    await this.db
      .update(llmUsage)
      .set({
        calls: baris.calls + 1,
        tokens_in: baris.tokens_in + tokensIn,
        tokens_out: baris.tokens_out + tokensOut,
        cost_est_usd: Number((baris.cost_est_usd + tambahanBiaya).toFixed(6)),
      })
      .where(eq(llmUsage.id, baris.id));
  }

  async catatCacheHit(
    workspaceId: string,
    day: string = new Date().toISOString().slice(0, 10),
  ): Promise<void> {
    const baris = await this.pastikanBarisHariIni(workspaceId, day);
    await this.db
      .update(llmUsage)
      .set({
        cache_hits: baris.cache_hits + 1,
      })
      .where(eq(llmUsage.id, baris.id));
  }
}
