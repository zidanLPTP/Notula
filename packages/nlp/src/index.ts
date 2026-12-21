export const VERSI_MESIN_NLP = '0.4.0';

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

export * from './aturan/muat-aturan.js';
export * from './pengurai/tipe-pengurai.js';
export * from './pengurai/deteksi-nomor.js';
export * from './pengurai/urai-sumber.js';
export * from './lapis0/adapter-sumber.js';
export * from './lapis0/mode-dokumen.js';
export * from './lapis0/deduplikasi.js';
export * from './lapis0/normalisasi.js';
export * from './lapis0/segmentasi.js';
export * from './lapis0/tanggal.js';
export * from './lapis0/penanggung-jawab.js';
export * from './lapis0/pertanyaan-terjawab.js';
export * from './lapis0/judul.js';
export * from './lapis0/tipe-ekstraksi.js';
export * from './lapis0/ekstrak.js';
export * from './klasifier/tipe-klasifier.js';
export * from './evaluasi/kemiripan.js';
export * from './klasifier/fitur.js';
export * from './klasifier/inferensi.js';
export * from './klasifier/latih.js';
export * from './klasifier/muat-model.js';
export * from './klasifier/validasi-silang.js';
export * from './evaluasi/metrik.js';
export * from './evaluasi/wer.js';
