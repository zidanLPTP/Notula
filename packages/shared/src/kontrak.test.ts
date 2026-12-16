import { describe, expect, it } from 'vitest';
import { DAFTAR_ALIAS_KUCING, skemaBuatProyek } from './index.js';

describe('Kontrak @notula/shared', () => {
  it('menyediakan minimal 30 alias kucing anonim', () => {
    expect(DAFTAR_ALIAS_KUCING.length).toBeGreaterThanOrEqual(30);
    expect(new Set(DAFTAR_ALIAS_KUCING).size).toBe(DAFTAR_ALIAS_KUCING.length);
  });

  it('menetapkan nilai bawaan category=lainnya dan color=batu saat buat proyek', () => {
    const hasil = skemaBuatProyek.parse({
      name: 'Skripsi KP',
      focus_summary: 'Menyusun dokumentasi dan implementasi inti.',
    });
    expect(hasil.category).toBe('lainnya');
    expect(hasil.color).toBe('batu');
  });
});
