import { z } from 'zod';

export const STATUS_EKSTRAKSI_DOKUMEN = [
  'pending',
  'processing',
  'completed',
  'partial_no_vlm',
  'failed',
] as const;

export const MODE_PARSER_DOKUMEN = ['local_text', 'vlm_enriched', 'rag_sidecar'] as const;

export const JENIS_ELEMEN_DOKUMEN = ['text', 'table', 'image', 'chart', 'equation'] as const;

export const STATUS_VISUAL_CHUNK = ['not_needed', 'described', 'needs_vlm'] as const;

export const MIME_DOKUMEN_DIIZINKAN = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'text/markdown',
  'text/csv',
] as const;

export const skemaUnggahDokumen = z
  .object({
    filename: z.string().trim().min(1, 'Nama berkas wajib diisi').max(200),
    mime_type: z.enum(MIME_DOKUMEN_DIIZINKAN),
    data_base64: z.string().trim().min(1, 'Isi berkas tidak boleh kosong'),
    keep_raw_file: z.boolean().optional().default(true),
  })
  .strict();

export const skemaDokumenDto = z.object({
  id: z.string(),
  workspace_id: z.string(),
  project_id: z.string(),
  filename: z.string(),
  mime_type: z.string(),
  byte_size: z.number().int().nonnegative(),
  content_hash: z.string(),
  page_count: z.number().int().nullable(),
  extraction_status: z.enum(STATUS_EKSTRAKSI_DOKUMEN),
  parser_mode: z.enum(MODE_PARSER_DOKUMEN),
  error_message: z.string().nullable(),
  chunk_count: z.number().int().nonnegative().optional().default(0),
  needs_vlm_count: z.number().int().nonnegative().optional().default(0),
  created_at: z.string(),
  updated_at: z.string(),
});

export const skemaChunkDokumenDto = z.object({
  id: z.string(),
  document_id: z.string(),
  page_number: z.number().int().nullable(),
  chunk_index: z.number().int().nonnegative(),
  element_type: z.enum(JENIS_ELEMEN_DOKUMEN),
  caption_or_heading: z.string().nullable(),
  content_text: z.string(),
  visual_summary_status: z.enum(STATUS_VISUAL_CHUNK),
  metadata_json: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});

export const skemaDetailDokumenDto = z.object({
  document: skemaDokumenDto,
  chunks: z.array(skemaChunkDokumenDto),
});

export const skemaSitasiDokumen = z.object({
  document_id: z.string(),
  filename: z.string(),
  chunk_id: z.string(),
  page_number: z.number().int().nullable(),
  element_type: z.enum(JENIS_ELEMEN_DOKUMEN),
  caption_or_heading: z.string().nullable(),
  visual_summary_status: z.enum(STATUS_VISUAL_CHUNK),
  quote: z.string(),
});

export type MasukanUnggahDokumen = z.infer<typeof skemaUnggahDokumen>;
export type DokumenDto = z.infer<typeof skemaDokumenDto>;
export type ChunkDokumenDto = z.infer<typeof skemaChunkDokumenDto>;
export type DetailDokumenDto = z.infer<typeof skemaDetailDokumenDto>;
export type SitasiDokumenDto = z.infer<typeof skemaSitasiDokumen>;
