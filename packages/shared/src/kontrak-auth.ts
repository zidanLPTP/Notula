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
  emailVerified: z.boolean().default(false),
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

export const skemaLupaSandi = z
  .object({
    email: z.string().trim().email('Alamat email tidak valid').max(180).toLowerCase(),
  })
  .strict();

export const skemaResetSandi = z
  .object({
    token: z.string().trim().min(16, 'Tautan atur ulang tidak valid').max(256),
    password: z
      .string()
      .min(8, 'Kata sandi minimal 8 karakter')
      .max(128, 'Kata sandi maksimal 128 karakter'),
  })
  .strict();

export const skemaVerifikasiEmail = z
  .object({
    token: z.string().trim().min(16, 'Tautan verifikasi tidak valid').max(256),
  })
  .strict();

export const skemaKirimUlangVerifikasi = z
  .object({
    email: z.string().trim().email('Alamat email tidak valid').max(180).toLowerCase(),
  })
  .strict();

export const skemaUbahSandi = z
  .object({
    current_password: z.string().min(1, 'Kata sandi saat ini wajib diisi').max(128),
    new_password: z
      .string()
      .min(8, 'Kata sandi baru minimal 8 karakter')
      .max(128, 'Kata sandi baru maksimal 128 karakter'),
    revoke_other_sessions: z.boolean().optional().default(true),
  })
  .strict()
  .refine((nilai) => nilai.new_password !== nilai.current_password, {
    message: 'Kata sandi baru harus berbeda dari kata sandi saat ini',
    path: ['new_password'],
  });

export const skemaHasilDaftar = z.object({
  user: skemaPengguna,
  workspace: skemaRuangKerjaAktif,
  requiresVerification: z.boolean().default(false),
});

export type MasukanDaftar = z.infer<typeof skemaDaftar>;
export type MasukanMasuk = z.infer<typeof skemaMasuk>;
export type MasukanSuntingProfil = z.infer<typeof skemaSuntingProfil>;
export type MasukanLupaSandi = z.infer<typeof skemaLupaSandi>;
export type MasukanResetSandi = z.infer<typeof skemaResetSandi>;
export type MasukanVerifikasiEmail = z.infer<typeof skemaVerifikasiEmail>;
export type MasukanKirimUlangVerifikasi = z.infer<typeof skemaKirimUlangVerifikasi>;
export type MasukanUbahSandi = z.infer<typeof skemaUbahSandi>;
export type PenggunaPublik = z.infer<typeof skemaPengguna>;
export type ProfilSaya = z.infer<typeof skemaProfilSaya>;
export type HasilDaftar = z.infer<typeof skemaHasilDaftar>;
