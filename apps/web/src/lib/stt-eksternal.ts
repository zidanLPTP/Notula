import {
  validasiBerkasAudio,
  type AdapterSTT,
  type HasilTranskripStt,
  type OpsiTranskripStt,
} from '@notula/shared';
import { panggilApi } from './klien-api.js';
import { MockAdapterSTT } from './stt-mock.js';

function arrayBufferKeBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const bagian: string[] = [];
  const ukuranPotong = 0x8000;
  for (let i = 0; i < bytes.length; i += ukuranPotong) {
    bagian.push(String.fromCharCode(...bytes.subarray(i, i + ukuranPotong)));
  }
  return btoa(bagian.join(''));
}

export class ExternalSttAdapter implements AdapterSTT {
  readonly nama = 'openai_stt';
  private readonly penguraiSubtitel = new MockAdapterSTT();

  imporTranskrip(namaBerkas: string, isiTeks: string): HasilTranskripStt {
    return this.penguraiSubtitel.imporTranskrip(namaBerkas, isiTeks);
  }

  async transkripsiAudio(berkas: File, opsi?: OpsiTranskripStt): Promise<HasilTranskripStt> {
    const cek = validasiBerkasAudio(berkas);
    if (!cek.valid) {
      throw new Error(cek.pesan);
    }

    opsi?.onProgress?.(20, 'Menyiapkan berkas rekaman untuk dikirim...');
    const buf =
      typeof berkas.arrayBuffer === 'function'
        ? await berkas.arrayBuffer()
        : await new Response(berkas).arrayBuffer();
    const audioBase64 = arrayBufferKeBase64(buf);

    opsi?.onProgress?.(55, 'Mengubah rekaman suara menjadi teks...');
    const hasil = await panggilApi<HasilTranskripStt>('/api/v1/stt/transcribe', {
      method: 'POST',
      signal: opsi?.signal,
      body: {
        file_name: berkas.name,
        mime_type: berkas.type || 'audio/mpeg',
        audio_base64: audioBase64,
        language: opsi?.bahasa ?? 'id',
      },
    });

    opsi?.onProgress?.(100, 'Transkrip siap ditinjau.');
    return hasil;
  }
}

export const adapterSttEksternal = new ExternalSttAdapter();
