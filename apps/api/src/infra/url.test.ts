import { describe, expect, it } from 'vitest';
import { hapusSlashAkhir } from './url.js';

describe('hapusSlashAkhir', () => {
  it('menghapus satu atau banyak garis miring di akhir teks', () => {
    expect(hapusSlashAkhir('https://contoh.id/')).toBe('https://contoh.id');
    expect(hapusSlashAkhir('https://contoh.id///')).toBe('https://contoh.id');
    expect(hapusSlashAkhir('/privacy//')).toBe('/privacy');
  });

  it('membiarkan teks tanpa garis miring akhir tetap utuh', () => {
    expect(hapusSlashAkhir('https://contoh.id/api')).toBe('https://contoh.id/api');
    expect(hapusSlashAkhir('')).toBe('');
  });

  it('mengembalikan string kosong bila seluruh karakter adalah garis miring', () => {
    expect(hapusSlashAkhir('/')).toBe('');
    expect(hapusSlashAkhir('///')).toBe('');
  });
});
