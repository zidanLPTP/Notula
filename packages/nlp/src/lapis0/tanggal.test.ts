import { describe, expect, it } from 'vitest';
import { resolveDates } from './tanggal.js';

const ACUAN_SENIN_WIB = '2026-12-14T09:00:00+07:00';

describe('resolveDates() - Tabel 7.4 dan kasus tepi tanggal Indonesia', () => {
  it.each([
    { teks: 'besok', expectedDate: '2026-12-15', expectedTime: undefined, approx: false },
    { teks: 'lusa', expectedDate: '2026-12-16', expectedTime: undefined, approx: false },
    { teks: 'Jumat', expectedDate: '2026-12-18', expectedTime: undefined, approx: false },
    { teks: 'Jumat ini', expectedDate: '2026-12-18', expectedTime: undefined, approx: false },
    { teks: 'Jumat depan', expectedDate: '2026-12-25', expectedTime: undefined, approx: false },
    {
      teks: 'Jumat depan jam 10',
      expectedDate: '2026-12-25',
      expectedTime: '10:00',
      approx: false,
    },
    { teks: 'hari minggu', expectedDate: '2026-12-20', expectedTime: undefined, approx: false },
    {
      teks: 'kumpul minggu aja',
      expectedDate: '2026-12-20',
      expectedTime: undefined,
      approx: false,
    },
    { teks: 'minggu ini', expectedDate: '2026-12-20', expectedTime: '23:59', approx: true },
    {
      teks: 'hari minggu depan',
      expectedDate: '2026-12-27',
      expectedTime: undefined,
      approx: false,
    },
    { teks: 'minggu depan', expectedDate: '2026-12-27', expectedTime: '23:59', approx: true },
    { teks: '20 Desember', expectedDate: '2026-12-20', expectedTime: undefined, approx: false },
    { teks: 'tgl 20', expectedDate: '2026-12-20', expectedTime: undefined, approx: false },
    { teks: '3 hari lagi', expectedDate: '2026-12-17', expectedTime: undefined, approx: false },
    { teks: 'akhir bulan', expectedDate: '2026-12-31', expectedTime: undefined, approx: true },
    { teks: 'nanti malam', expectedDate: '2026-12-14', expectedTime: '19:00', approx: true },
  ])(
    'menyelesaikan Tabel 7.4: "$teks" -> $expectedDate',
    ({ teks, expectedDate, expectedTime, approx }) => {
      const hasil = resolveDates(teks, { anchorIso: ACUAN_SENIN_WIB, tz: 'Asia/Jakarta' });
      expect(hasil).not.toBeNull();
      expect(hasil!.resolved).toBe(true);
      expect(hasil!.date).toBe(expectedDate);
      expect(hasil!.time).toBe(expectedTime);
      expect(hasil!.approx).toBe(approx);
    },
  );

  it('mempertahankan ungkapan terikat peristiwa seperti "sebelum UTS" dan "setelah rapat berikutnya" sebagai unresolved', () => {
    const uts = resolveDates('kumpul laporan sebelum UTS ya', { anchorIso: ACUAN_SENIN_WIB });
    expect(uts).not.toBeNull();
    expect(uts!.resolved).toBe(false);
    expect(uts!.raw.toLowerCase()).toBe('sebelum uts');

    const rapat = resolveDates('kita cek setelah rapat berikutnya', { anchorIso: ACUAN_SENIN_WIB });
    expect(rapat).not.toBeNull();
    expect(rapat!.resolved).toBe(false);
  });

  it('membedakan konteks "minggu" tanpa bergantung huruf kapital dan menandai "minggu" polos sebagai needsCheck', () => {
    const hariMinggu = resolveDates('kita bahas hari minggu saja', { anchorIso: ACUAN_SENIN_WIB });
    expect(hariMinggu?.date).toBe('2026-12-20');
    expect(hariMinggu?.needsCheck).toBe(false);

    const mingguPolos = resolveDates('kumpul minggu aja', { anchorIso: ACUAN_SENIN_WIB });
    expect(mingguPolos?.date).toBe('2026-12-20');
    expect(mingguPolos?.needsCheck).toBe(true);

    const sabtuMinggu = resolveDates('libur sabtu/minggu pagi', { anchorIso: ACUAN_SENIN_WIB });
    expect(sabtuMinggu?.date).toBe('2026-12-19');
    expect(sabtuMinggu?.needsCheck).toBe(false);

    const mingguSore = resolveDates('kumpul minggu sore', { anchorIso: ACUAN_SENIN_WIB });
    expect(mingguSore?.date).toBe('2026-12-20');
    expect(mingguSore?.time).toBe('16:00');
    expect(mingguSore?.needsCheck).toBe(false);
  });

  it('menangani kasus tepi: acuan hari Jumat, ganti bulan, ganti tahun, tahun kabisat, jam 12 malam, dan rentang proyek', () => {
    // Acuan hari Jumat 18/12/2026 -> "Jumat" mengacu ke +7 hari (25/12/2026), kecuali "hari ini".
    const acuanJumat = '2026-12-18T10:00:00+07:00';
    expect(resolveDates('kirim Jumat', { anchorIso: acuanJumat })?.date).toBe('2026-12-25');
    expect(resolveDates('kirim hari ini', { anchorIso: acuanJumat })?.date).toBe('2026-12-18');

    // Ganti bulan ("tgl 5" saat acuan 25/12/2026 -> 05/01/2027) & ganti tahun ("10 Januari" saat 14/12/2026 -> 2027-01-10)
    expect(resolveDates('tgl 5', { anchorIso: '2026-12-25T09:00:00+07:00' })?.date).toBe(
      '2027-01-05',
    );
    expect(resolveDates('10 Januari', { anchorIso: ACUAN_SENIN_WIB })?.date).toBe('2027-01-10');

    // Tahun kabisat 2024 vs non-kabisat 2026 pada akhir bulan Februari
    expect(resolveDates('akhir bulan', { anchorIso: '2024-02-10T09:00:00+07:00' })?.date).toBe(
      '2024-02-29',
    );
    expect(resolveDates('akhir bulan', { anchorIso: '2026-02-10T09:00:00+07:00' })?.date).toBe(
      '2026-02-28',
    );

    // Jam 12 malam -> 00:00 hari berikutnya dengan needsCheck=true
    const jam12Malam = resolveDates('jam 12 malam', { anchorIso: ACUAN_SENIN_WIB });
    expect(jam12Malam?.date).toBe('2026-12-15');
    expect(jam12Malam?.time).toBe('00:00');
    expect(jam12Malam?.needsCheck).toBe(true);

    // Tanggal di luar rentang proyek (> 14 hari) ditandai needsCheck = true
    const luarProyek = resolveDates('20 Februari 2027', {
      anchorIso: ACUAN_SENIN_WIB,
      projectStartDate: '2026-12-01',
      projectEndDate: '2027-01-10',
    });
    expect(luarProyek?.needsCheck).toBe(true);
  });
});
