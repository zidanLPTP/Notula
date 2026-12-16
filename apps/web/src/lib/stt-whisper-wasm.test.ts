import { afterEach, describe, expect, it, vi } from 'vitest';
import { hapusCacheModelAudio, muatAtauCacheModelAudio } from './cache-model-audio.js';
import { WhisperWasmAdapterSTT } from './stt-whisper-wasm.js';
import type { PesanKeluarWorkerStt } from './stt-worker.js';

describe('WhisperWasmAdapterSTT & Cache Model Audio', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('menjalankan transkripsi di Web Worker palsu dan menghentikan worker saat selesai', async () => {
    const terminateMock = vi.fn();
    const postMessageMock = vi.fn();

    vi.stubGlobal('SharedArrayBuffer', ArrayBuffer);
    vi.stubGlobal('Worker', class {});
    const buatWorker = () => {
      const workerPalsu = {
        onmessage: null as ((ev: MessageEvent<PesanKeluarWorkerStt>) => void) | null,
        onerror: null as ((ev: ErrorEvent) => void) | null,
        terminate: terminateMock,
        postMessage: (msg: unknown) => {
          postMessageMock(msg);
          queueMicrotask(() => {
            workerPalsu.onmessage?.({
              data: {
                type: 'progress',
                persen: 60,
                keterangan: 'Mengubah rekaman suara menjadi teks di perangkatmu...',
              },
            } as MessageEvent<PesanKeluarWorkerStt>);
            workerPalsu.onmessage?.({
              data: {
                type: 'done',
                hasil: {
                  raw_text: 'Tolong Budi cek jadwal rapat besok.',
                  segments: [
                    {
                      start_ms: 0,
                      end_ms: 5000,
                      speaker_label: null,
                      text: 'Tolong Budi cek jadwal rapat besok.',
                    },
                  ],
                  has_speakers: false,
                  duration_ms: 5000,
                  detected_subformat: 'whisper_wasm',
                },
              },
            } as MessageEvent<PesanKeluarWorkerStt>);
          });
        },
      };
      return workerPalsu as unknown as Worker;
    };

    const adapter = new WhisperWasmAdapterSTT({ buatWorker });
    const berkas = new File([new Uint8Array(64)], 'catatan.mp3', { type: 'audio/mpeg' });
    const progres: number[] = [];

    const hasil = await adapter.transkripsiAudio(berkas, {
      bahasa: 'id',
      onProgress: (p) => progres.push(p),
    });

    expect(hasil.detected_subformat).toBe('whisper_wasm');
    expect(hasil.has_speakers).toBe(false);
    expect(progres.at(-1)).toBe(100);
    expect(postMessageMock).toHaveBeenCalledTimes(1);
    expect(terminateMock).toHaveBeenCalledTimes(1);
  });

  it('membatalkan transkripsi rapi lewat AbortController dan memanggil worker.terminate()', async () => {
    const terminateMock = vi.fn();
    vi.stubGlobal('SharedArrayBuffer', ArrayBuffer);
    vi.stubGlobal('Worker', class {});

    const adapter = new WhisperWasmAdapterSTT({
      buatWorker: () =>
        ({
          onmessage: null,
          onerror: null,
          terminate: terminateMock,
          postMessage: () => undefined,
        }) as unknown as Worker,
    });

    const controller = new AbortController();
    const berkas = new File([new Uint8Array(64)], 'rapat.wav', { type: 'audio/wav' });
    const janji = adapter.transkripsiAudio(berkas, { signal: controller.signal });

    setTimeout(() => controller.abort(), 5);

    await expect(janji).rejects.toThrow(/dibatalkan/i);
    expect(terminateMock).toHaveBeenCalledTimes(1);
  });

  it('menyimpan bobot model ke Cache Storage pada unduhan pertama dan membaca dari cache berikutnya', async () => {
    const penyimpanan = new Map<string, Response>();
    vi.stubGlobal('caches', {
      open: async () => ({
        match: async (kunci: string) => penyimpanan.get(kunci),
        put: async (kunci: string, res: Response) => {
          penyimpanan.set(kunci, res);
        },
        delete: async (kunci: string) => penyimpanan.delete(kunci),
      }),
      delete: async () => {
        penyimpanan.clear();
        return true;
      },
    });

    const fetchMock = vi.fn(async () => {
      return new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { 'Content-Type': 'application/octet-stream' },
      });
    });

    const pertama = await muatAtauCacheModelAudio('/models/whisper-tiny-id.bin', {
      fetchImpl: fetchMock,
    });
    const kedua = await muatAtauCacheModelAudio('/models/whisper-tiny-id.bin', {
      fetchImpl: fetchMock,
    });

    expect(pertama?.byteLength).toBe(4);
    expect(kedua?.byteLength).toBe(4);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await hapusCacheModelAudio('/models/whisper-tiny-id.bin');
    expect(penyimpanan.size).toBe(0);
  });
});
