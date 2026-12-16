import { z } from 'zod';

export const MODE_PEMERIKSAAN = ['off', 'local', 'cloud'] as const;
export type ProcessingMode = (typeof MODE_PEMERIKSAAN)[number];

export const skemaPengaturanPemeriksaan = z.object({
  mode: z.enum(MODE_PEMERIKSAAN),
  base_url: z.string().nullable(),
  model: z.string().nullable(),
  has_api_key: z.boolean(),
  monthly_budget_usd: z.number().nonnegative(),
  redact_pii: z.boolean(),
});

export type PengaturanPemeriksaanDto = z.infer<typeof skemaPengaturanPemeriksaan>;

export const skemaSimpanPengaturanPemeriksaan = z
  .object({
    mode: z.enum(MODE_PEMERIKSAAN),
    base_url: z.string().trim().max(300).nullable().optional(),
    model: z.string().trim().max(120).nullable().optional(),
    api_key: z.string().trim().max(300).nullable().optional(),
    monthly_budget_usd: z.number().min(0).max(500).default(5),
    redact_pii: z.boolean().default(true),
  })
  .strict();

export type MasukanPengaturanPemeriksaan = z.infer<typeof skemaSimpanPengaturanPemeriksaan>;

export const skemaStatistikKuota = z.object({
  month: z.string(),
  calls: z.number().int().nonnegative(),
  tokens_in: z.number().int().nonnegative(),
  tokens_out: z.number().int().nonnegative(),
  cost_est_usd: z.number().nonnegative(),
  monthly_budget_usd: z.number().nonnegative(),
  cache_hits: z.number().int().nonnegative(),
  cache_hit_ratio: z.number().min(0).max(1),
  budget_reached: z.boolean(),
});

export type StatistikKuotaDto = z.infer<typeof skemaStatistikKuota>;

export const skemaKeluaranLapis1 = z
  .object({
    is_actionable: z.boolean(),
    kind: z.enum(['task', 'decision', 'question', 'note', 'other']),
    title: z.string().trim().min(1).max(120),
    assignee_name: z.string().trim().max(80).nullable(),
    due_text: z.string().trim().max(100).nullable(),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export type KeluaranLapis1 = z.infer<typeof skemaKeluaranLapis1>;
