import { z } from 'zod';
import { KATEGORI_PROYEK, WARNA_PROYEK } from './konstanta.js';

const skemaTanggalOpsional = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD')
  .nullable()
  .optional();

export const skemaBuatProyek = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama proyek minimal 2 karakter')
      .max(100, 'Nama proyek maksimal 100 karakter'),
    focus_summary: z
      .string()
      .trim()
      .min(3, 'Fokus bahasan minimal 3 karakter')
      .max(400, 'Fokus bahasan maksimal 400 karakter'),
    category: z.enum(KATEGORI_PROYEK).default('lainnya'),
    color: z.enum(WARNA_PROYEK).default('batu'),
    start_date: skemaTanggalOpsional,
    end_date: skemaTanggalOpsional,
  })
  .strict();

export const skemaSuntingProyek = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    focus_summary: z.string().trim().min(3).max(400).optional(),
    category: z.enum(KATEGORI_PROYEK).optional(),
    color: z.enum(WARNA_PROYEK).optional(),
    start_date: skemaTanggalOpsional,
    end_date: skemaTanggalOpsional,
  })
  .strict();

export const skemaProyek = z.object({
  id: z.string(),
  workspace_id: z.string(),
  name: z.string(),
  category: z.enum(KATEGORI_PROYEK),
  focus_summary: z.string(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  color: z.enum(WARNA_PROYEK),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type MasukanBuatProyek = z.infer<typeof skemaBuatProyek>;
export type MasukanSuntingProyek = z.infer<typeof skemaSuntingProyek>;
export type ProyekDto = z.infer<typeof skemaProyek>;
