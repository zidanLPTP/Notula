import { z } from 'zod';

export const skemaBuatOrang = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(1, 'Nama tampilan wajib diisi')
      .max(80, 'Nama tampilan maksimal 80 karakter'),
    aliases: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  })
  .strict();

export const skemaSuntingOrang = z
  .object({
    display_name: z.string().trim().min(1).max(80).optional(),
    aliases: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  })
  .strict();

export const skemaOrang = z.object({
  id: z.string(),
  workspace_id: z.string(),
  display_name: z.string(),
  aliases: z.array(z.string()),
  user_id: z.string().nullable(),
});

export type MasukanBuatOrang = z.infer<typeof skemaBuatOrang>;
export type MasukanSuntingOrang = z.infer<typeof skemaSuntingOrang>;
export type OrangDto = z.infer<typeof skemaOrang>;
