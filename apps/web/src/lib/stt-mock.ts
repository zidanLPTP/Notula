import {
  BATAS_UKURAN_AUDIO_MB,
  validasiBerkasAudio,
  type AdapterSTT,
  type HasilTranskripStt,
  type OpsiTranskripStt,
  type SegmenTranskripStt,
} from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';

const RE_WAKTU_CUE =
  /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})/;

function hitungMsCue(jam: string | undefined, menit: string, detik: string, ms: string): number {
  const h = jam ? Number(jam) : 0;
  return ((h * 60 + Number(menit)) * 60 + Number(detik)) * 1000 + Number(ms);
}

function jedaSingkat(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MockAdapterSTT implements AdapterSTT {
  readonly nama = 'simulasi-transkrip-lokal';

  async transkripsiAudio(berkas: File, opsi?: OpsiTranskripStt): Promise<HasilTranskripStt> {
    const validasi = validasiBerkasAudio(
      { name: berkas.name, size: berkas.size, type: berkas.type },
      BATAS_UKURAN_AUDIO_MB,
    );
    if (!validasi.valid) {
      throw new Error(validasi.pesan);
    }

    opsi?.onProgress?.(20, TEKS_UI.sumber.progresCekBerkas);
    await jedaSingkat(20);
    opsi?.onProgress?.(60, TEKS_UI.sumber.audioSedangProses);
    await jedaSingkat(20);
    opsi?.onProgress?.(95, TEKS_UI.sumber.progresSiapkanPratinjau);
    await jedaSingkat(15);

    const namaTanpaEks = berkas.name.replace(/\.[^.]+$/, '') || 'rekaman-rapat';
    const segmenContoh: SegmenTranskripStt[] = [
      {
        start_ms: 500,
        end_ms: 5800,
        speaker_label: null,
        text: `Pembukaan catatan suara (${namaTanpaEks}): mari kita bahas jadwal tindak lanjut minggu ini.`,
      },
      {
        start_ms: 6200,
        end_ms: 13500,
        speaker_label: null,
        text: 'Tolong Dina perbarui ringkasan rancangan sebelum hari Jumat siang.',
      },
      {
        start_ms: 14000,
        end_ms: 21200,
        speaker_label: null,
        text: 'Catatan: berkas bahan demo disiapkan bersama di folder proyek.',
      },
    ];

    const rawText = [
      '1',
      '00:00:00,500 --> 00:00:05,800',
      segmenContoh[0]!.text,
      '',
      '2',
      '00:00:06,200 --> 00:00:13,500',
      segmenContoh[1]!.text,
      '',
      '3',
      '00:00:14,000 --> 00:00:21,200',
      segmenContoh[2]!.text,
    ].join('\n');

    return {
      raw_text: rawText,
      segments: segmenContoh,
      has_speakers: false,
      duration_ms: 21_200,
      detected_subformat: 'audio_mock',
    };
  }

  imporTranskrip(namaBerkas: string, isiTeks: string): HasilTranskripStt {
    const baris = isiTeks.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const segments: SegmenTranskripStt[] = [];
    let adaPembicara = false;

    for (let i = 0; i < baris.length; i += 1) {
      const m = RE_WAKTU_CUE.exec(baris[i]!.trim());
      if (!m) continue;

      const start_ms = hitungMsCue(m[1], m[2]!, m[3]!, m[4]!);
      const end_ms = hitungMsCue(m[5], m[6]!, m[7]!, m[8]!);
      const teksBaris: string[] = [];

      for (let j = i + 1; j < baris.length; j += 1) {
        const t = baris[j]!.trim();
        if (!t) break;
        if (RE_WAKTU_CUE.test(t)) break;
        if (/^\d+$/.test(t) && baris[j + 1] && RE_WAKTU_CUE.test(baris[j + 1]!.trim())) {
          break;
        }
        teksBaris.push(t);
        i = j;
      }

      const gabungan = teksBaris.join(' ').trim();
      if (!gabungan) continue;

      const idxTitikDua = gabungan.indexOf(': ');
      let speaker_label: string | null = null;
      let isi = gabungan;
      if (idxTitikDua > 0 && idxTitikDua <= 32) {
        speaker_label = gabungan.slice(0, idxTitikDua).trim();
        isi = gabungan.slice(idxTitikDua + 2).trim();
        adaPembicara = true;
      }

      segments.push({ start_ms, end_ms, speaker_label, text: isi });
    }

    const subformat = namaBerkas.toLowerCase().endsWith('.vtt') ? 'vtt' : 'srt';
    return {
      raw_text: isiTeks,
      segments,
      has_speakers: adaPembicara,
      duration_ms: segments[segments.length - 1]?.end_ms ?? null,
      detected_subformat: subformat,
    };
  }
}

export const adapterSttBawaan = new MockAdapterSTT();
