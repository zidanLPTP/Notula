import aturanIdJson from '../../rules/id.json' with { type: 'json' };

export interface AturanPenanda {
  direktif: string[];
  kata_kerja_perintah: string[];
  komitmen: string[];
  kewajiban: string[];
  relawan: string[];
  tenggat: string[];
  keputusan: string[];
  pertanyaan: string[];
  catatan_eksplisit: string[];
  selesai: string[];
  diundur: string[];
  batal: string[];
  penolakan?: string[];
  konfirmasi_pendek: string[];
  jawaban_langsung_awal: string[];
  pertanyaan_waktu: string[];
  pertanyaan_orang: string[];
  kata_sapaan: string[];
  kata_kelompok_tanpa_pj: string[];
  kata_ganti_ambigu: string[];
  pengisi_judul: string[];
  awalan_sopan_santun: string[];
  candaan_kondisional?: string[];
}

export interface AturanBahasaId {
  singkatan: Record<string, string>;
  huruf_berulang: Record<string, string>;
  emoji_konfirmasi: string[];
  singkatan_titik: string[];
  penanda: AturanPenanda;
  stopwords: string[];
  bukan_nama: string[];
  nama_umum: string[];
  istilah_domain: string[];
  bulan_id: Record<string, number>;
  hari_id: Record<string, number>;
  bagian_hari: Record<string, number>;
  ungkapan_peristiwa: string[];
}

export const ATURAN_ID: AturanBahasaId = aturanIdJson as AturanBahasaId;
