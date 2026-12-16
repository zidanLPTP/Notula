import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { KeluaranLapis1 } from '@notula/shared';
import type { BasisDataNotula } from '../db/client.js';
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

  ambil(kunci: string): KeluaranLapis1 | null {
    const row = this.db.select().from(llmCache).where(eq(llmCache.key, kunci)).get();
    if (!row) return null;
    try {
      return JSON.parse(row.response) as KeluaranLapis1;
    } catch {
      return null;
    }
  }

  simpan(kunci: string, keluaran: KeluaranLapis1): void {
    const sekarang = new Date().toISOString();
    this.db
      .insert(llmCache)
      .values({
        key: kunci,
        response: JSON.stringify(keluaran),
        created_at: sekarang,
      })
      .onConflictDoUpdate({
        target: llmCache.key,
        set: {
          response: JSON.stringify(keluaran),
          created_at: sekarang,
        },
      })
      .run();
  }
}
