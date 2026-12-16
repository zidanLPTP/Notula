import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

// Aktifkan dukungan metadata OpenAPI pada skema Zod sebelum deklarasi skema kontrak apa pun.
extendZodWithOpenApi(z);

export const KATEGORI_PROYEK = ['kuliah', 'kepanitiaan', 'kerja', 'pribadi', 'lainnya'] as const;
export type KategoriProyek = (typeof KATEGORI_PROYEK)[number];

export const WARNA_PROYEK = ['batu', 'laut', 'toska', 'nila', 'beri', 'kayu'] as const;
export type WarnaProyek = (typeof WARNA_PROYEK)[number];

export const JENIS_ITEM = ['task', 'decision', 'question', 'note'] as const;
export type ItemKind = (typeof JENIS_ITEM)[number];

export const STATUS_TINJAU = ['draft', 'confirmed', 'rejected'] as const;
export type ReviewState = (typeof STATUS_TINJAU)[number];

export const STATUS_KERJA = ['todo', 'doing', 'done', 'dropped'] as const;
export type WorkState = (typeof STATUS_KERJA)[number];

export const JENIS_SUMBER = ['text', 'audio'] as const;
export type SourceType = (typeof JENIS_SUMBER)[number];

export const IZIN_BERBAGI = ['view', 'edit'] as const;
export type SharePermission = (typeof IZIN_BERBAGI)[number];

export const DAFTAR_ALIAS_KUCING = [
  'Kucing Gendut',
  'Mpus Bulu',
  'Bola Bulu Basah',
  'Kucing Persia',
  'Si Meng',
  'Mochi Oren',
  'Cemong Manis',
  'Si Belang',
  'Mpus Kampung',
  'Kucing Tidur',
  'Meong Santai',
  'Paws Putih',
  'Kucing Kardus',
  'Si Kumis',
  'Bolu Kukus',
  'Mpus Cokelat',
  'Kucing Jendela',
  'Oyen Pemberani',
  'Si Abu',
  'Mpus Kopi Susu',
  'Kucing Selimut',
  'Meong Malam',
  'Si Buntal',
  'Kucing Kaus Kaki',
  'Mpus Guling',
  'Bola Kapas',
  'Kucing Pelangi Pagi',
  'Si Loreng',
  'Mpus Manja',
  'Kucing Duduk Rapi',
  'Meong Tenang',
  'Si Ekor Panjang',
] as const;
