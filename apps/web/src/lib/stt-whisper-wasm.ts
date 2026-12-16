import {
  validasiBerkasAudio,
  type AdapterSTT,
  type HasilTranskripStt,
  type OpsiTranskripStt,
} from '@notula/shared';
import { MockAdapterSTT } from './stt-mock.js';
import type { PesanKeluarWorkerStt, PesanMasukWorkerStt } from './stt-worker.js';

export interface DukunganAudioPerangkat {
  didukung: boolean;
  alasan?: string;
}

export function cekDukunganAudioPerangkat(): DukunganAudioPerangkat {
  if (typeof Worker === 'undefined') {
    return { didukung: false, alasan: 'Peramban tidak mendukung pekerja latar belakang.' };
  }
  if (typeof WebAssembly !== 'object') {
    return { didukung: false, alasan: 'Peramban tidak mendukung pemrosesan audio lokal.' };
  }
  if (typeof SharedArrayBuffer === 'undefined') {
    return {
      didukung: false,
      alasan: 'Mode isolasi memori peramban tidak aktif untuk pemrosesan audio lokal.',
    };
  }
  return { didukung: true };
}

export interface OpsiKonstruktorWhisperWasm {
  modelUrl?: string;
  buatWorker?: () => Worker;
  fallbackAdapter?: AdapterSTT;
}

export class WhisperWasmAdapterSTT implements AdapterSTT {
  readonly nama = 'whisper_wasm';
  private readonly modelUrl: string;
  private readonly buatWorker: () => Worker;
  private readonly fallbackAdapter: AdapterSTT;

  constructor(opsi: OpsiKonstruktorWhisperWasm = {}) {
    this.modelUrl = opsi.modelUrl ?? '/models/whisper-tiny-id.bin';
    this.buatWorker =
      opsi.buatWorker ??
      (() =>
        new Worker(new URL('./stt-worker.ts', import.meta.url), {
          type: 'module',
        }));
    this.fallbackAdapter = opsi.fallbackAdapter ?? new MockAdapterSTT();
  }

  imporTranskrip(namaBerkas: string, isiTeks: string): HasilTranskripStt {
    return this.fallbackAdapter.imporTranskrip(namaBerkas, isiTeks);
  }

  async transkripsiAudio(berkas: File, opsi?: OpsiTranskripStt): Promise<HasilTranskripStt> {
    const cek = validasiBerkasAudio(berkas);
    if (!cek.valid) {
      throw new Error(cek.pesan);
    }

    if (opsi?.signal?.aborted) {
      throw new DOMException('Transkripsi dibatalkan.', 'AbortError');
    }

    const dukungan = cekDukunganAudioPerangkat();
    if (!dukungan.didukung) {
      // Fallback aman agar pengguna tetap bisa melanjutkan pratinjau tanpa buntu.
      return this.fallbackAdapter.transkripsiAudio(berkas, opsi);
    }

    opsi?.onProgress?.(10, 'Memeriksa berkas rekaman...');
    const bufferAudio =
      typeof berkas.arrayBuffer === 'function'
        ? await berkas.arrayBuffer()
        : await new Response(berkas).arrayBuffer();

    return new Promise<HasilTranskripStt>((resolve, reject) => {
      let selesai = false;
      const worker = this.buatWorker();

      const bersihkan = () => {
        opsi?.signal?.removeEventListener('abort', tanganiBatal);
        worker.terminate();
      };

      const tanganiBatal = () => {
        if (selesai) return;
        selesai = true;
        bersihkan();
        reject(new DOMException('Transkripsi dibatalkan.', 'AbortError'));
      };

      opsi?.signal?.addEventListener('abort', tanganiBatal, { once: true });

      worker.onmessage = (ev: MessageEvent<PesanKeluarWorkerStt>) => {
        if (selesai) return;
        const msg = ev.data;
        if (msg.type === 'progress') {
          opsi?.onProgress?.(msg.persen, msg.keterangan);
          return;
        }
        if (msg.type === 'done') {
          selesai = true;
          bersihkan();
          opsi?.onProgress?.(100, 'Transkrip siap ditinjau.');
          resolve(msg.hasil);
          return;
        }
        if (msg.type === 'error') {
          selesai = true;
          bersihkan();
          if (msg.kode === 'MODEL_TIDAK_TERSEDIA') {
            this.fallbackAdapter.transkripsiAudio(berkas, opsi).then(resolve, reject);
            return;
          }
          reject(new Error(msg.pesan));
        }
      };

      worker.onerror = () => {
        if (selesai) return;
        selesai = true;
        bersihkan();
        this.fallbackAdapter.transkripsiAudio(berkas, opsi).then(resolve, reject);
      };

      const pesan: PesanMasukWorkerStt = {
        fileName: berkas.name,
        sizeBytes: berkas.size,
        language: opsi?.bahasa ?? 'id',
        modelUrl: this.modelUrl,
        audioBuffer: bufferAudio,
      };
      worker.postMessage(pesan, [bufferAudio]);
    });
  }
}

export const adapterSttPerangkat = new WhisperWasmAdapterSTT();
