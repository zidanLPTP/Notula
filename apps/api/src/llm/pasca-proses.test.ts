import { describe, expect, it } from 'vitest';
import { rapikanPascaProsesLlm, type ItemEkstraksiDenganDeskripsi } from './utama.js';

const ANCHOR = '2026-12-21T09:00:00+07:00';

function buatItem(overrides: Partial<ItemEkstraksiDenganDeskripsi>): ItemEkstraksiDenganDeskripsi {
  return {
    kind: 'task',
    title: 'Tugas uji contoh',
    confidence: 0.85,
    needsCheck: false,
    tier: 'classifier',
    evidence: [{ segmentIdx: 1, start: 0, end: 10, quote: 'Tugas uji' }],
    triggers: ['llm_first'],
    ...overrides,
  };
}

describe('rapikanPascaProsesLlm', () => {
  it('memperbaiki jam sore, pukul 20.00, dan EOD ke waktu lokal WIB yang tepat', () => {
    const hasil = rapikanPascaProsesLlm(
      [
        buatItem({
          title: 'Pasang spanduk promo toko',
          due: { iso: '2026-12-21T02:00:00.000Z', approx: false, raw: 'hari ini sore jam 4', resolved: true },
        }),
        buatItem({
          title: 'Kirim file desain final',
          due: { iso: '2026-12-22T02:00:00.000Z', approx: false, raw: 'besok EOD', resolved: true },
        }),
        buatItem({
          title: 'Rapat rutin lapangan',
          due: { iso: '2026-12-22T02:00:00.000Z', approx: false, raw: 'besok pukul 20.00', resolved: true },
        }),
      ],
      ANCHOR,
      'Asia/Jakarta',
    );
    expect(hasil[0]!.due?.iso).toBe('2026-12-21T09:00:00.000Z'); // 16:00 WIB
    expect(hasil[1]!.due?.iso).toBe('2026-12-22T10:00:00.000Z'); // 17:00 WIB
    expect(hasil[2]!.due?.iso).toBe('2026-12-22T13:00:00.000Z'); // 20:00 WIB
  });

  it('menahan minggu kedua Januari dan menandai tahun tidak wajar', () => {
    const hasil = rapikanPascaProsesLlm(
      [
        buatItem({
          title: 'Rapat evaluasi berikutnya',
          due: { iso: '2026-12-27T02:00:00.000Z', approx: false, raw: 'minggu kedua Januari', resolved: true },
        }),
        buatItem({
          title: 'Kirim arsip lama',
          due: { iso: '2020-01-10T02:00:00.000Z', approx: false, raw: '10 Januari 2020', resolved: true },
        }),
      ],
      ANCHOR,
      'Asia/Jakarta',
    );
    expect(hasil[0]!.due?.resolved).toBe(false);
    expect(hasil[0]!.due?.iso).toBe('');
    expect(hasil[0]!.needsCheck).toBe(true);
    expect(hasil[1]!.needsCheck).toBe(true);
  });

  it('menggabungkan duplikat lintas chunk tetapi tidak menghapus dua item berbeda pada tanggal sama', () => {
    const hasil = rapikanPascaProsesLlm(
      [
        buatItem({
          title: 'Siapkan laporan anggaran acara tahunan',
          due: { iso: '2026-12-22T02:00:00.000Z', approx: false, raw: '22 Des', resolved: true },
          evidence: [{ segmentIdx: 1, start: 0, end: 10, quote: 'a' }],
        }),
        buatItem({
          title: 'Siapkan laporan anggaran acara tahunan',
          due: { iso: '2026-12-22T02:00:00.000Z', approx: false, raw: '22 Desember', resolved: true },
          evidence: [{ segmentIdx: 8, start: 0, end: 10, quote: 'b' }],
        }),
        buatItem({
          title: 'Booking ruangan seminar lantai tiga',
          due: { iso: '2026-12-22T02:00:00.000Z', approx: false, raw: '22 Des', resolved: true },
          evidence: [{ segmentIdx: 3, start: 0, end: 10, quote: 'c' }],
        }),
      ],
      ANCHOR,
      'Asia/Jakarta',
    );
    expect(hasil).toHaveLength(2);
    expect(hasil[0]!.evidence).toHaveLength(2);
  });
});
