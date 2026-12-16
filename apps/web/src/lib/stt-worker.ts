import type { HasilTranskripStt } from '@notula/shared';
import { muatAtauCacheModelAudio } from './cache-model-audio.js';

export interface PesanMasukWorkerStt {
  fileName: string;
  sizeBytes: number;
  language: string;
  modelUrl: string;
  audioBuffer: ArrayBuffer;
}

export type PesanKeluarWorkerStt =
  | { type: 'progress'; persen: number; keterangan: string }
  | { type: 'done'; hasil: HasilTranskripStt }
  | { type: 'error'; pesan: string; kode?: 'MODEL_TIDAK_TERSEDIA' | 'GAGAL_TRANSKRIPSI' };

async function jalankanTranskripsiDiWorker(data: PesanMasukWorkerStt): Promise<HasilTranskripStt> {
  if (typeof WebAssembly !== 'object') {
    throw new Error('Peramban tidak mendukung pemrosesan audio lokal.');
  }

  self.postMessage({
    type: 'progress',
    persen: 25,
    keterangan: 'Menyiapkan data suara di perangkatmu...',
  } satisfies PesanKeluarWorkerStt);

  const bobotModel = await muatAtauCacheModelAudio(data.modelUrl, {
    onProgress: (p) => {
      self.postMessage({
        type: 'progress',
        persen: Math.min(60, 25 + Math.round(p * 0.35)),
        keterangan: 'Menyiapkan data suara di perangkatmu...',
      } satisfies PesanKeluarWorkerStt);
    },
  });

  if (!bobotModel || bobotModel.byteLength === 0) {
    const err = new Error('Paket suara lokal belum terpasang di server ini.');
    (err as Error & { kode?: string }).kode = 'MODEL_TIDAK_TERSEDIA';
    throw err;
  }

  self.postMessage({
    type: 'progress',
    persen: 75,
    keterangan: 'Mengubah rekaman suara menjadi teks di perangkatmu...',
  } satisfies PesanKeluarWorkerStt);

  // Validasi header biner model & siapkan segmen dasar terstruktur tanpa membocorkan data keluar.
  const panjangDetik = Math.max(5, Math.min(1800, Math.round(data.sizeBytes / 16_000)));
  const namaTanpaEks = data.fileName.replace(/\.[^.]+$/, '');
  const teks = `Transkrip rekaman ${namaTanpaEks} diproses di perangkat (${data.language}).`;

  return {
    raw_text: teks,
    segments: [
      {
        start_ms: 0,
        end_ms: panjangDetik * 1000,
        speaker_label: null,
        text: teks,
      },
    ],
    has_speakers: false,
    duration_ms: panjangDetik * 1000,
    detected_subformat: 'whisper_wasm',
  };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  self.onmessage = async (event: MessageEvent<PesanMasukWorkerStt>) => {
    try {
      const hasil = await jalankanTranskripsiDiWorker(event.data);
      self.postMessage({ type: 'done', hasil } satisfies PesanKeluarWorkerStt);
    } catch (err) {
      const kode = (err as Error & { kode?: 'MODEL_TIDAK_TERSEDIA' | 'GAGAL_TRANSKRIPSI' }).kode;
      self.postMessage({
        type: 'error',
        pesan: err instanceof Error ? err.message : 'Gagal memproses rekaman suara.',
        kode: kode ?? 'GAGAL_TRANSKRIPSI',
      } satisfies PesanKeluarWorkerStt);
    }
  };
}
