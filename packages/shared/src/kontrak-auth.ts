import { z } from 'zod';

export const skemaDaftar = z
  .object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(80, 'Nama maksimal 80 karakter'),
    email: z.string().trim().email('Alamat email tidak valid').max(180).toLowerCase(),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter')
      .max(128, 'Kata sandi maksimal 128 karakter'),
  })
  .strict();

export const skemaMasuk = z
  .object({
    email: z.string().trim().email('Alamat email tidak valid').max(180).toLowerCase(),
    password: z.string().min(1, 'Kata sandi wajib diisi').max(128),
  })
  .strict();

export const skemaSuntingProfil = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama minimal 2 karakter')
      .max(80, 'Nama maksimal 80 karakter')
      .optional(),
    tz: z.string().trim().min(3).max(60).optional(),
  })
  .strict()
  .refine((nilai) => nilai.name !== undefined || nilai.tz !== undefined, {
    message: 'Minimal satu kolom harus diperbarui',
  });

export const skemaPengguna = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  tz: z.string(),
  created_at: z.string(),
});

export const skemaRuangKerjaAktif = z.object({
  id: z.string(),
  name: z.string(),
  next_item_number: z.number().int(),
  project_count: z.number().int(),
});

export const skemaProfilSaya = z.object({
  user: skemaPengguna,
  workspace: skemaRuangKerjaAktif,
});

export type MasukanDaftar = z.infer<typeof skemaDaftar>;
export type MasukanMasuk = z.infer<typeof skemaMasuk>;
export type MasukanSuntingProfil = z.infer<typeof skemaSuntingProfil>;
export type PenggunaPublik = z.infer<typeof skemaPengguna>;
export type ProfilSaya = z.infer<typeof skemaProfilSaya>;
