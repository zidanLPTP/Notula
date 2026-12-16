import { z } from 'zod';
import { JENIS_ITEM, STATUS_KERJA, STATUS_TINJAU } from './konstanta.js';

export const TINGKAT_EKSTRAKTOR = ['rules', 'classifier', 'llm'] as const;
export type ExtractorTier = (typeof TINGKAT_EKSTRAKTOR)[number];

export const TIPE_EVENT_ITEM = [
  'created',
  'edited',
  'merged',
  'unmerged',
  'status_changed',
  'due_changed',
] as const;
export type ItemEventType = (typeof TIPE_EVENT_ITEM)[number];

export const TIPE_PROPOSAL_ITEM = [
  'merge',
  'status_done',
  'status_postpone',
  'status_drop',
] as const;
export type ProposalType = (typeof TIPE_PROPOSAL_ITEM)[number];

export const STATUS_PROPOSAL = ['pending', 'accepted', 'dismissed'] as const;
export type ProposalStatus = (typeof STATUS_PROPOSAL)[number];

export function formatNomorTampil(displayNumber: number): string {
  return `#NTL-${String(displayNumber).padStart(3, '0')}`;
}

export const skemaKutipanBukti = z.object({
  id: z.string(),
  item_id: z.string(),
  source_id: z.string(),
  source_title: z.string().nullable().optional(),
  segment_id: z.string().nullable(),
  segment_idx: z.number().int().positive().nullable(),
  start_offset: z.number().int().nonnegative().nullable(),
  end_offset: z.number().int().nonnegative().nullable(),
  quote: z.string(),
  created_at: z.string(),
});

export type KutipanBuktiDto = z.infer<typeof skemaKutipanBukti>;

export const skemaEventItem = z.object({
  id: z.string(),
  item_id: z.string(),
  type: z.enum(TIPE_EVENT_ITEM),
  actor_label: z.string(),
  payload: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});

export type EventItemDto = z.infer<typeof skemaEventItem>;

export const skemaProposalItem = z.object({
  id: z.string(),
  workspace_id: z.string(),
  project_id: z.string(),
  source_id: z.string(),
  draft_item_id: z.string().nullable(),
  target_item_id: z.string(),
  target_display_number: z.number().int().positive().optional(),
  target_display_code: z.string().optional(),
  target_title: z.string().optional(),
  proposal_type: z.enum(TIPE_PROPOSAL_ITEM),
  proposed_payload: z.record(z.string(), z.unknown()),
  score: z.number().nullable(),
  status: z.enum(STATUS_PROPOSAL),
  created_at: z.string(),
  resolved_at: z.string().nullable(),
});

export type ProposalItemDto = z.infer<typeof skemaProposalItem>;

export const skemaItem = z.object({
  id: z.string(),
  workspace_id: z.string(),
  project_id: z.string(),
  display_number: z.number().int().positive(),
  display_code: z.string(),
  kind: z.enum(JENIS_ITEM),
  title: z.string(),
  description: z.string(),
  assignee_person_id: z.string().nullable(),
  assignee_name: z.string().nullable().optional(),
  assignee_reason: z.string().nullable(),
  candidate_assignee_name: z.string().nullable(),
  due_at: z.string().nullable(),
  due_raw: z.string().nullable(),
  due_approx: z.boolean(),
  review_state: z.enum(STATUS_TINJAU),
  work_state: z.enum(STATUS_KERJA),
  confidence: z.number().min(0).max(1),
  needs_check: z.boolean(),
  possibly_answered: z.boolean(),
  extractor_tier: z.enum(TINGKAT_EKSTRAKTOR),
  canonical_id: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  mentions: z.array(skemaKutipanBukti).optional(),
});

export type ItemDto = z.infer<typeof skemaItem>;

export const skemaDetailItem = z.object({
  item: skemaItem,
  mentions: z.array(skemaKutipanBukti),
  events: z.array(skemaEventItem),
  proposals: z.array(skemaProposalItem),
  merged_children: z.array(
    z.object({
      id: z.string(),
      display_number: z.number().int().positive(),
      display_code: z.string(),
      title: z.string(),
    }),
  ),
});

export type DetailItemDto = z.infer<typeof skemaDetailItem>;

export const skemaBuatItemManual = z
  .object({
    project_id: z.string().min(1),
    kind: z.enum(JENIS_ITEM).default('note'),
    title: z.string().trim().min(2, 'Judul minimal 2 karakter').max(200),
    description: z.string().trim().max(2000).optional(),
    assignee_person_id: z.string().nullable().optional(),
    assignee_name: z.string().trim().min(1).max(80).nullable().optional(),
    due_at: z.string().trim().max(64).nullable().optional(),
    due_raw: z.string().trim().max(100).nullable().optional(),
    work_state: z.enum(STATUS_KERJA).optional(),
    review_state: z.enum(STATUS_TINJAU).optional(),
    source_id: z.string().min(1).optional(),
    segment_id: z.string().min(1).nullable().optional(),
    quote: z
      .string()
      .trim()
      .transform((v) => v.slice(0, 200))
      .optional(),
  })
  .strict()
  .refine((d) => !d.segment_id || Boolean(d.source_id), {
    message: 'segment_id tidak boleh dikirim tanpa source_id',
    path: ['segment_id'],
  });

export type MasukanBuatItemManual = z.infer<typeof skemaBuatItemManual>;

export const skemaSuntingItem = z
  .object({
    kind: z.enum(JENIS_ITEM).optional(),
    title: z.string().trim().min(2, 'Judul minimal 2 karakter').max(200).optional(),
    description: z.string().trim().max(2000).optional(),
    assignee_person_id: z.string().nullable().optional(),
    assignee_name: z.string().trim().min(1).max(80).nullable().optional(),
    due_at: z.string().trim().max(64).nullable().optional(),
    due_raw: z.string().trim().max(100).nullable().optional(),
    due_approx: z.boolean().optional(),
    review_state: z.enum(STATUS_TINJAU).optional(),
    work_state: z.enum(STATUS_KERJA).optional(),
    possibly_answered: z.boolean().optional(),
  })
  .strict();

export type MasukanSuntingItem = z.infer<typeof skemaSuntingItem>;

export const skemaAksiMassalItem = z
  .object({
    action: z.enum(['accept_confident', 'accept_selected', 'reject_selected']),
    project_id: z.string().min(1),
    source_id: z.string().optional(),
    item_ids: z.array(z.string().min(1)).max(200).optional(),
    min_confidence: z.number().min(0).max(1).optional(),
  })
  .strict();

export type MasukanAksiMassalItem = z.infer<typeof skemaAksiMassalItem>;

export const skemaOverridesGabung = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    assignee_person_id: z.string().min(1).nullable().optional(),
    due_at: z.string().trim().max(64).nullable().optional(),
  })
  .strict();

export type OverridesGabungDto = z.infer<typeof skemaOverridesGabung>;

export const skemaGabungItem = z
  .object({
    target_item_id: z.string().min(1),
    overrides: skemaOverridesGabung.optional(),
  })
  .strict();

export type MasukanGabungItem = z.infer<typeof skemaGabungItem>;

export const skemaTerimaProposal = z
  .object({
    overrides: skemaOverridesGabung.optional(),
  })
  .strict();

export type MasukanTerimaProposal = z.infer<typeof skemaTerimaProposal>;

export const skemaFilterItem = z.object({
  project_id: z.string().optional(),
  source_id: z.string().optional(),
  review_state: z.enum(STATUS_TINJAU).optional(),
  work_state: z.enum(STATUS_KERJA).optional(),
  kind: z.enum(JENIS_ITEM).optional(),
  assignee: z.string().optional(),
  due_before: z.string().optional(),
  q: z.string().optional(),
});

export type FilterItemQuery = z.infer<typeof skemaFilterItem>;
