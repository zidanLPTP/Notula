export const VERSI_MESIN_NLP = '0.2.0';

export interface AcuanWaktu {
  anchor: Date;
  tz: string;
}

/**
 * Mengembalikan label status kesiapan paket NLP pada fondasi awal.
 */
export function cekKesiapanMesinNlp(acuan: AcuanWaktu): {
  versi: string;
  anchorIso: string;
  tz: string;
} {
  return {
    versi: VERSI_MESIN_NLP,
    anchorIso: acuan.anchor.toISOString(),
    tz: acuan.tz,
  };
}

export * from './pengurai/tipe-pengurai.js';
export * from './pengurai/deteksi-nomor.js';
export * from './pengurai/urai-sumber.js';
