import { z } from 'zod';
import { JENIS_SUMBER } from './konstanta.js';
import {
  BATAS_UKURAN_AUDIO_MB,
  EKSTENSI_AUDIO_DIIZINKAN,
  MIME_AUDIO_DIIZINKAN,
} from './kontrak-stt.js';

export const RETENSI_SUMBER = ['delete_after_processing', '7d', '30d', 'keep'] as const;
export type RetentionPolicy = (typeof RETENSI_SUMBER)[number];

export const STATUS_SUMBER = ['pending', 'processing', 'done', 'failed'] as const;
export type SourceStatus = (typeof STATUS_SUMBER)[number];

export const FORMAT_SUMBER = [
  'chat_timestamp',
  'transcript_timestamp',
  'plain_dialog',
  'free_text',
] as const;
export type DetectedSourceFormat = (typeof FORMAT_SUMBER)[number];

export const skemaMetaAudio = z
  .object({
    file_name: z.string().trim().min(1).max(255),
    mime_type: z.enum(MIME_AUDIO_DIIZINKAN).optional(),
    extension: z.enum(EKSTENSI_AUDIO_DIIZINKAN).optional(),
    size_bytes: z
      .number()
      .int()
      .positive()
      .max(BATAS_UKURAN_AUDIO_MB * 1024 * 1024),
    duration_ms: z.number().int().nonnegative().nullable().optional(),
    adapter: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export const skemaBuatSumber = z
  .object({
    type: z.enum(JENIS_SUMBER),
    title: z
      .string()
      .trim()
      .min(2, 'Judul sumber minimal 2 karakter')
      .max(150, 'Judul sumber maksimal 150 karakter'),
    occurred_at: z
      .string()
      .trim()
      .min(4, 'Tanggal kejadian tidak valid')
      .max(64)
      .nullable()
      .optional(),
    raw_text: z.string().trim().min(1, 'Isi catatan atau transkrip tidak boleh kosong'),
    retention: z.enum(RETENSI_SUMBER).default('keep'),
    single_speaker_owner: z.boolean().default(false),
    participants: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
    pilihanMesin: z.enum(['lanjutan', 'lokal']).optional(),
    audio_meta: skemaMetaAudio.optional(),
  })
  .strict();

export const skemaSegmen = z.object({
  id: z.string(),
  source_id: z.string(),
  idx: z.number().int().positive(),
  speaker_label: z.string().nullable(),
  is_phone_label: z.boolean(),
  person_id: z.string().nullable(),
  ts: z.string().nullable(),
  start_ms: z.number().int().nonnegative().nullable(),
  end_ms: z.number().int().nonnegative().nullable(),
  text: z.string(),
});

export const skemaMetaSumber = z.object({
  detected_format: z.enum(FORMAT_SUMBER),
  has_speakers: z.boolean(),
  single_speaker_owner: z.boolean(),
  participants: z.array(z.string()),
  filtered_system_count: z.number().int().nonnegative(),
  line_count: z.number().int().nonnegative(),
  parse_ms: z.number().nonnegative(),
  nlp_ms: z.number().nonnegative().optional(),
  llm_ms: z.number().nonnegative().optional(),
  modeEkstraksi: z.enum(['off', 'selective', 'llm_first']).optional(),
  pilihanMesin: z.enum(['lanjutan', 'lokal']).optional(),
  jalurHasil: z.enum(['lokal', 'bawaan', 'lanjutan', 'fallback_lokal']).optional(),
  alasanFallback: z
    .enum([
      'budget_exhausted',
      'rate_limit',
      'timeout',
      'auth_error',
      'invalid_response',
      'unconfigured',
      'chunk_limit',
    ])
    .optional(),
  audio_file_name: z.string().nullable().optional(),
  audio_size_bytes: z.number().int().nonnegative().nullable().optional(),
  stt_adapter: z.string().nullable().optional(),
});

export const skemaSumber = z.object({
  id: z.string(),
  workspace_id: z.string(),
  project_id: z.string(),
  type: z.enum(JENIS_SUMBER),
  title: z.string(),
  occurred_at: z.string().nullable(),
  content_hash: z.string(),
  raw_text: z.string().nullable(),
  meta: skemaMetaSumber,
  status: z.enum(STATUS_SUMBER),
  progress_step: z.string().nullable(),
  retention: z.enum(RETENSI_SUMBER),
  delete_at: z.string().nullable(),
  created_by: z.string(),
  created_at: z.string(),
  error: z.string().nullable(),
  segment_count: z.number().int().nonnegative().optional(),
});

export const skemaPeringatanDuplikat = z.object({
  existing_source_id: z.string(),
  existing_title: z.string(),
  message: z.string(),
});

export const skemaDetailSumber = z.object({
  source: skemaSumber,
  segments: z.array(skemaSegmen),
});

export const skemaResponBuatSumber = z.object({
  source: skemaSumber,
  segments: z.array(skemaSegmen),
  duplicate_warning: skemaPeringatanDuplikat.nullable(),
});

export type MetaAudioMasukan = z.infer<typeof skemaMetaAudio>;
export type MasukanBuatSumber = z.infer<typeof skemaBuatSumber>;
export type SegmenDto = z.infer<typeof skemaSegmen>;
export type MetaSumberDto = z.infer<typeof skemaMetaSumber>;
export type SumberDto = z.infer<typeof skemaSumber>;
export type PeringatanDuplikatDto = z.infer<typeof skemaPeringatanDuplikat>;
export type DetailSumberDto = z.infer<typeof skemaDetailSumber>;
export type ResponBuatSumberDto = z.infer<typeof skemaResponBuatSumber>;
