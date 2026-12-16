const OFFSET_ZONA_WIB_MENIT: Record<string, number> = {
  'Asia/Jakarta': 7 * 60,
  'Asia/Pontianak': 7 * 60,
  'Asia/Makassar': 8 * 60,
  'Asia/Ujung_Pandang': 8 * 60,
  'Asia/Jayapura': 9 * 60,
  UTC: 0,
  'Etc/UTC': 0,
};

const CACHE_PEMFORMAT_UTC = new Map<string, Intl.DateTimeFormat>();

function ambilPemformatZona(tz: string): Intl.DateTimeFormat {
  let fmt = CACHE_PEMFORMAT_UTC.get(tz);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    CACHE_PEMFORMAT_UTC.set(tz, fmt);
  }
  return fmt;
}

function ambilOffsetMenitDariIntl(utcMsPerkiraan: number, tz: string): number {
  const petaTetap = OFFSET_ZONA_WIB_MENIT[tz];
  if (petaTetap !== undefined) return petaTetap;

  try {
    const pemformat = ambilPemformatZona(tz);
    const bagian = pemformat.formatToParts(new Date(utcMsPerkiraan));
    const peta = new Map<string, number>();
    for (const item of bagian) {
      if (item.type !== 'literal') {
        peta.set(item.type, Number(item.value));
      }
    }
    const y = peta.get('year');
    const m = peta.get('month');
    const d = peta.get('day');
    const h = peta.get('hour');
    const min = peta.get('minute');
    const s = peta.get('second');
    if (
      y === undefined ||
      m === undefined ||
      d === undefined ||
      h === undefined ||
      min === undefined ||
      s === undefined
    ) {
      return 7 * 60;
    }
    const msLokal = Date.UTC(y, m - 1, d, h === 24 ? 0 : h, min, s);
    return Math.round((msLokal - utcMsPerkiraan) / 60_000);
  } catch {
    return 7 * 60;
  }
}

export function perluasTahunDuaDigit(tahunAngka: number, teksTahun: string): number {
  if (teksTahun.length === 4) return tahunAngka;
  return tahunAngka >= 70 ? 1900 + tahunAngka : 2000 + tahunAngka;
}

export function konversiAmPm(jam: number, ampm?: string): number {
  if (!ampm) return jam;
  const tag = ampm.trim().toUpperCase();
  if (tag === 'AM') {
    return jam === 12 ? 0 : jam;
  }
  if (tag === 'PM') {
    return jam < 12 ? jam + 12 : jam;
  }
  return jam;
}

/**
 * Mengubah komponen tanggal & waktu lokal menjadi ISO-8601 UTC berdasarkan zona waktu pengguna.
 */
export function konversiLokalKeIsoUtc(komponen: {
  tahun: number;
  bulan: number;
  hari: number;
  jam: number;
  menit: number;
  detik: number;
  tz: string;
}): string | null {
  const { tahun, bulan, hari, jam, menit, detik, tz } = komponen;
  if (
    bulan < 1 ||
    bulan > 12 ||
    hari < 1 ||
    hari > 31 ||
    jam < 0 ||
    jam > 23 ||
    menit < 0 ||
    menit > 59 ||
    detik < 0 ||
    detik > 59
  ) {
    return null;
  }
  const kandidatUtc = Date.UTC(tahun, bulan - 1, hari, jam, menit, detik);
  const ujiKalender = new Date(kandidatUtc);
  if (
    ujiKalender.getUTCFullYear() !== tahun ||
    ujiKalender.getUTCMonth() !== bulan - 1 ||
    ujiKalender.getUTCDate() !== hari
  ) {
    return null;
  }
  const offsetMenit = ambilOffsetMenitDariIntl(kandidatUtc, tz);
  return new Date(kandidatUtc - offsetMenit * 60_000).toISOString();
}
