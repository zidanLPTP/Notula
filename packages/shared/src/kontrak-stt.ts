import { z } from 'zod';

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
  detected_subformat?: 'srt' | 'vtt' | 'audio_mock' | 'whisper_wasm' | 'openai_stt';
}

export interface OpsiTranskripStt {
  bahasa?: string;
  signal?: AbortSignal;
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

export const skemaSttTranskripsiInput = z.object({
  file_name: z.string().trim().min(1).max(255),
  mime_type: z.string().trim().max(120).optional().default(''),
  audio_base64: z.string().min(4),
  language: z.string().trim().min(2).max(16).optional().default('id'),
  base_url: z.string().trim().url().optional(),
  model: z.string().trim().min(1).max(120).optional(),
});

export type SttTranskripsiInput = z.infer<typeof skemaSttTranskripsiInput>;

export interface ResponsSegmenSttEksternal {
  start?: number;
  end?: number;
  speaker?: string | null;
  text?: string;
}

export interface ResponsSttEksternal {
  text?: string;
  duration?: number;
  segments?: ResponsSegmenSttEksternal[];
}

/**
 * Mengubah respons STT OpenAI-compatible (dengan atau tanpa diarisasi pembicara)
 * menjadi HasilTranskripStt standar Notula.
 */
export function konversiResponsSttEksternal(data: ResponsSttEksternal): HasilTranskripStt {
  const segmenList = Array.isArray(data.segments) ? data.segments : [];
  const segmenHasil: SegmenTranskripStt[] = [];
  let adaPembicara = false;

  for (const s of segmenList) {
    const teks = (s.text ?? '').trim();
    if (!teks) continue;
    const pembicara = s.speaker?.trim() ? s.speaker.trim() : null;
    if (pembicara) adaPembicara = true;
    segmenHasil.push({
      start_ms: Math.max(0, Math.round((s.start ?? 0) * 1000)),
      end_ms: Math.max(0, Math.round((s.end ?? s.start ?? 0) * 1000)),
      speaker_label: pembicara,
      text: teks,
    });
  }

  const teksMentah =
    segmenHasil.length > 0
      ? segmenHasil
          .map((s) => (s.speaker_label ? `${s.speaker_label}: ${s.text}` : s.text))
          .join('\n')
      : (data.text ?? '').trim();

  if (segmenHasil.length === 0 && teksMentah) {
    segmenHasil.push({
      start_ms: 0,
      end_ms: Math.max(0, Math.round((data.duration ?? 0) * 1000)),
      speaker_label: null,
      text: teksMentah,
    });
  }

  return {
    raw_text: teksMentah,
    segments: segmenHasil,
    has_speakers: adaPembicara,
    duration_ms:
      typeof data.duration === 'number'
        ? Math.round(data.duration * 1000)
        : segmenHasil.length > 0
          ? segmenHasil[segmenHasil.length - 1]!.end_ms
          : null,
    detected_subformat: 'openai_stt',
  };
}
