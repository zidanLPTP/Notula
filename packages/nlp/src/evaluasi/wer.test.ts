import { describe, expect, it } from 'vitest';
import { hitungWer } from './wer.js';

describe('hitungWer', () => {
  it('mengembalikan WER 0 saat teks identik walau kapitalisasi dan tanda baca berbeda', () => {
    const hasil = hitungWer(
      'Tolong Dina kirim proposal besok pagi!',
      'tolong dina kirim proposal besok pagi',
    );
    expect(hasil.wer).toBe(0);
    expect(hasil.sub).toBe(0);
    expect(hasil.del).toBe(0);
    expect(hasil.ins).toBe(0);
    expect(hasil.jumlahKataRef).toBe(6);
  });

  it('menghitung substitusi, delesi, dan insersi tingkat kata secara tepat', () => {
    const hasil = hitungWer(
      'Rina tolong cek RAB sebelum Jumat',
      'Rino cek RAB sebelum Jumah pagi',
    );
    // 'Rina'->'Rino' (sub), 'tolong' dihapus (del), 'Jumat'->'Jumah' (sub), 'pagi' ditambah (ins) = 4 / 6
    expect(hasil.sub).toBe(2);
    expect(hasil.del).toBe(1);
    expect(hasil.ins).toBe(1);
    expect(hasil.jumlahKataRef).toBe(6);
    expect(hasil.wer).toBeCloseTo(4 / 6, 4);
  });

  it('menangani referensi kosong dengan aman', () => {
    expect(hitungWer('', '').wer).toBe(0);
    expect(hitungWer('', 'halo dunia').wer).toBe(1);
  });
});
