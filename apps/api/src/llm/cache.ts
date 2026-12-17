import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { KeluaranLapis1 } from '@notula/shared';
import type { BasisDataNotula } from '../db/client.js';
import { bacaJsonKolom } from '../db/json-kolom.js';
import { llmCache } from '../db/schema.js';

export const VERSI_PROMPT_LAPIS1 = 'v1.0';

export function buatKunciCacheLlm(
  cuplikan: string,
  model: string,
  versiPrompt: string = VERSI_PROMPT_LAPIS1,
): string {
  return crypto
    .createHash('sha256')
    .update(`${versiPrompt}\n${model}\n${cuplikan}`, 'utf8')
    .digest('hex');
}

export class CacheLlmRepository {
  constructor(private readonly db: BasisDataNotula) {}

  async ambil(kunci: string): Promise<KeluaranLapis1 | null> {
    return this.ambilJson<KeluaranLapis1>(kunci);
  }

  async simpan(kunci: string, keluaran: KeluaranLapis1): Promise<void> {
    return this.simpanJson(kunci, keluaran);
  }

  async ambilJson<T>(kunci: string): Promise<T | null> {
    const [row] = await this.db.select().from(llmCache).where(eq(llmCache.key, kunci)).limit(1);
    if (!row) return null;
    return bacaJsonKolom<T | null>(row.response, null);
  }

  async simpanJson<T>(kunci: string, keluaran: T): Promise<void> {
    const sekarang = new Date().toISOString();
    const nilai = keluaran as unknown as Record<string, unknown>;
    await this.db
      .insert(llmCache)
      .values({
        key: kunci,
        response: nilai,
        created_at: sekarang,
      })
      .onConflictDoUpdate({
        target: llmCache.key,
        set: {
          response: nilai,
          created_at: sekarang,
        },
      });
  }
}
