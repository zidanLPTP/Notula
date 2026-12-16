import { z } from 'zod';
import { IZIN_BERBAGI, JENIS_ITEM, STATUS_KERJA, WARNA_PROYEK } from './konstanta.js';
import { skemaItem } from './kontrak-item.js';

export const TIPE_TARGET_BERBAGI = ['project', 'source'] as const;
export type ShareTargetType = (typeof TIPE_TARGET_BERBAGI)[number];

export const skemaBuatShareLink = z
  .object({
    target_type: z.enum(TIPE_TARGET_BERBAGI),
    target_id: z.string().min(1),
    permission: z.enum(IZIN_BERBAGI).default('view'),
    include_raw_text: z.boolean().default(false),
  })
  .strict();

export type MasukanBuatShareLink = z.infer<typeof skemaBuatShareLink>;

export const skemaSuntingShareLink = z
  .object({
    permission: z.enum(IZIN_BERBAGI).optional(),
    include_raw_text: z.boolean().optional(),
  })
  .strict();

export type MasukanSuntingShareLink = z.infer<typeof skemaSuntingShareLink>;

export const skemaShareLink = z.object({
  id: z.string(),
  workspace_id: z.string(),
  target_type: z.enum(TIPE_TARGET_BERBAGI),
  target_id: z.string(),
  target_title: z.string().optional(),
  permission: z.enum(IZIN_BERBAGI),
  include_raw_text: z.boolean(),
  revoked_at: z.string().nullable(),
  created_at: z.string(),
});

export type ShareLinkDto = z.infer<typeof skemaShareLink>;

// Allowlist 5 field aman untuk mutasi tamu Editor (review_state, project_id, canonical_id ditolak .strict()).
export const skemaMutasiTamu = z
  .object({
    title: z.string().trim().min(2, 'Judul minimal 2 karakter').max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    work_state: z.enum(STATUS_KERJA).optional(),
    assignee_person_id: z.string().nullable().optional(),
    due_at: z.string().trim().max(64).nullable().optional(),
  })
  .strict();

export type MasukanMutasiTamu = z.infer<typeof skemaMutasiTamu>;

export const skemaResponShared = z.object({
  guest_alias: z.string(),
  permission: z.enum(IZIN_BERBAGI),
  target_type: z.enum(TIPE_TARGET_BERBAGI),
  include_raw_text: z.boolean(),
  project: z.object({
    id: z.string(),
    name: z.string(),
    focus_summary: z.string(),
    color: z.enum(WARNA_PROYEK),
  }),
  source: z
    .object({
      id: z.string(),
      title: z.string(),
      raw_text: z.string().nullable().optional(),
    })
    .nullable(),
  people: z.array(
    z.object({
      id: z.string(),
      display_name: z.string(),
    }),
  ),
  items: z.array(skemaItem),
});

export type ResponSharedDto = z.infer<typeof skemaResponShared>;

export const skemaQueryKalender = z.object({
  from: z.string().optional(),
  to: z.string().optional(),
  project_id: z.string().optional(),
});

export type QueryKalender = z.infer<typeof skemaQueryKalender>;

export const skemaEventKalender = z.object({
  id: z.string(),
  project_id: z.string(),
  project_name: z.string(),
  project_color: z.enum(WARNA_PROYEK),
  display_number: z.number().int().positive(),
  display_code: z.string(),
  kind: z.enum(JENIS_ITEM),
  title: z.string(),
  work_state: z.enum(STATUS_KERJA),
  assignee_name: z.string().nullable(),
  due_at: z.string(),
  due_raw: z.string().nullable(),
});

export type EventKalenderDto = z.infer<typeof skemaEventKalender>;

export const skemaQueryCariGlobal = z.object({
  q: z.string().trim().min(1).max(120),
});

export interface HasilCariGlobalDto {
  items: Array<{
    id: string;
    project_id: string;
    project_name: string;
    display_code: string;
    title: string;
    kind: (typeof JENIS_ITEM)[number];
  }>;
  segments: Array<{
    segment_id: string;
    source_id: string;
    source_title: string;
    project_id: string;
    project_name: string;
    idx: number;
    text: string;
  }>;
}
