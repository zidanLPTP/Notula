import { z } from 'zod';
import { skemaSitasiDokumen } from './kontrak-dokumen.js';

export const skemaTanyaProyekInput = z.object({
  question: z.string().trim().min(2).max(500),
  max_sources: z.number().int().min(1).max(10).optional().default(6),
});

export type TanyaProyekInput = z.infer<typeof skemaTanyaProyekInput>;

export const skemaSitasiSegmen = z.object({
  source_id: z.string(),
  source_title: z.string(),
  segment_id: z.string(),
  segment_idx: z.number().int().nonnegative(),
  speaker_label: z.string().nullable(),
  quote: z.string(),
});

export type SitasiSegmenDto = z.infer<typeof skemaSitasiSegmen>;

export const skemaTanyaProyekRespon = z.object({
  answer: z.string(),
  mode: z.enum(['extractive', 'assisted']),
  citations: z.array(skemaSitasiSegmen),
  document_citations: z.array(skemaSitasiDokumen).optional().default([]),
  total_matched: z.number().int().nonnegative(),
});

export type TanyaProyekResponDto = z.infer<typeof skemaTanyaProyekRespon>;
