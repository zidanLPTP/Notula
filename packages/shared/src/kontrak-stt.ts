export const BATAS_UKURAN_TEKS_KB = 1024;
export const BATAS_UKURAN_TEKS_BYTE = BATAS_UKURAN_TEKS_KB * 1024;
export const BATAS_BARIS_TEKS = 10_000;

export const BATAS_UKURAN_AUDIO_MB = 25;
export const BATAS_UKURAN_AUDIO_BYTE = BATAS_UKURAN_AUDIO_MB * 1024 * 1024;

export const EKSTENSI_AUDIO_DIIZINKAN = ['.mp3', '.wav', '.m4a', '.ogg', '.webm'] as const;

export const MIME_AUDIO_DIIZINKAN = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
] as const;

export interface SegmenTranskripStt {
  start_ms: number;
  end_ms: number;
  speaker_label?: string | null;
  text: string;
}

export interface HasilTranskripStt {
  raw_text: string;
  segments: SegmenTranskripStt[];
  has_speakers: boolean;
  duration_ms?: number | null;
  detected_subformat?: 'srt' | 'vtt' | 'audio_mock' | 'whisper_wasm';
}

export interface OpsiTranskripStt {
  bahasa?: string;
  onProgress?: (persen: number, keterangan: string) => void;
}

/**
 * Kontrak standar modul pengubah rekaman suara menjadi transkrip teks.
 * Di tahap ini diimplementasikan oleh MockAdapterSTT; implementasi lokal penuh hadir di TA1.
 */
export interface AdapterSTT {
  readonly nama: string;
  transkripsiAudio(berkas: File, opsi?: OpsiTranskripStt): Promise<HasilTranskripStt>;
  imporTranskrip(namaBerkas: string, isiTeks: string): HasilTranskripStt;
}

export type HasilValidasiBerkasAudio =
  | { valid: true }
  | {
      valid: false;
      kode: 'UKURAN_AUDIO_MELEBIHI_BATAS' | 'FORMAT_AUDIO_TIDAK_DIDUKUNG';
      pesan: string;
    };

/**
 * Memvalidasi batas ukuran (default 25 MB) dan format MIME/ekstensi berkas audio.
 */
export function validasiBerkasAudio(
  berkas: { name: string; size: number; type?: string },
  batasMb: number = BATAS_UKURAN_AUDIO_MB,
): HasilValidasiBerkasAudio {
  const batasByte = batasMb * 1024 * 1024;
  if (berkas.size <= 0) {
    return {
      valid: false,
      kode: 'FORMAT_AUDIO_TIDAK_DIDUKUNG',
      pesan: 'Berkas rekaman tidak boleh kosong.',
    };
  }
  if (berkas.size > batasByte) {
    return {
      valid: false,
      kode: 'UKURAN_AUDIO_MELEBIHI_BATAS',
      pesan: `Ukuran berkas audio melebihi batas maksimal ${batasMb} MB.`,
    };
  }

  const namaKecil = berkas.name.trim().toLowerCase();
  const ekstensiCocok = EKSTENSI_AUDIO_DIIZINKAN.some((eks) => namaKecil.endsWith(eks));
  const tipeKecil = (berkas.type ?? '').trim().toLowerCase().split(';')[0] ?? '';
  const mimeCocok =
    tipeKecil === ''
      ? ekstensiCocok
      : (MIME_AUDIO_DIIZINKAN as readonly string[]).includes(tipeKecil);

  if (!ekstensiCocok || !mimeCocok) {
    return {
      valid: false,
      kode: 'FORMAT_AUDIO_TIDAK_DIDUKUNG',
      pesan: `Format audio tidak didukung. Gunakan ${EKSTENSI_AUDIO_DIIZINKAN.join(', ')}.`,
    };
  }

  return { valid: true };
}
