import { apakahLabelNomorTelepon } from './deteksi-nomor.js';
import type { SegmenTerurai } from './tipe-pengurai.js';

// Pola rentang waktu SRT/VTT berwaktu linear:
// "00:01:02,500 --> 00:01:05,000" atau "01:02.500 --> 01:05.000"
const RE_RENTANG_SUBTITEL =
  /^(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})\s*-->\s*(?:(\d{1,2}):)?(\d{2}):(\d{2})[.,](\d{3})(?:\s+.*)?$/;

const RE_TAG_SUARA_VTT = /^<v(?:\.[^>\s]+)?\s+([^>]+)>(.+)$/i;

function hitungMs(
  jamStr: string | undefined,
  menitStr: string,
  detikStr: string,
  msStr: string,
): number {
  const jam = jamStr ? Number(jamStr) : 0;
  return ((jam * 60 + Number(menitStr)) * 60 + Number(detikStr)) * 1000 + Number(msStr);
}

function bersihkanTagSederhana(teks: string): string {
  // Hapus tag gaya HTML subtitel secara linear tanpa regex backtracking.
  let hasil = '';
  let diDalamTag = false;
  for (let i = 0; i < teks.length; i += 1) {
    const ch = teks[i]!;
    if (ch === '<') {
      diDalamTag = true;
      continue;
    }
    if (ch === '>') {
      diDalamTag = false;
      continue;
    }
    if (!diDalamTag) {
      hasil += ch;
    }
  }
  return hasil.trim();
}

function ekstrakPembicaraTeks(isi: string): { speaker: string | null; teks: string } {
  const trimmed = isi.trim();
  const tagVtt = RE_TAG_SUARA_VTT.exec(trimmed);
  if (tagVtt) {
    const pembicara = tagVtt[1]!.trim();
    const isiTeks = bersihkanTagSederhana(tagVtt[2]!);
    return { speaker: pembicara || null, teks: isiTeks };
  }

  const bersih = bersihkanTagSederhana(trimmed);
  const idxTitikDua = bersih.indexOf(': ');
  if (idxTitikDua > 0 && idxTitikDua <= 40) {
    const calon = bersih.slice(0, idxTitikDua).trim();
    if (!/^\d+$/.test(calon) && !calon.includes('http')) {
      return { speaker: calon, teks: bersih.slice(idxTitikDua + 2).trim() };
    }
  }
  return { speaker: null, teks: bersih };
}

export interface HasilUraiSubtitel {
  cocok: boolean;
  segments: SegmenTerurai[];
}

/**
 * Menguraikan transkrip berformat `.srt` atau `.vtt` menjadi segmen berstempel `start_ms`/`end_ms`.
 */
export function cobaUraiSubtitel(
  barisDenganOffset: Array<{ teks: string; offsetStart: number; offsetEnd: number }>,
): HasilUraiSubtitel {
  const indeksRentang: number[] = [];
  for (let i = 0; i < barisDenganOffset.length; i += 1) {
    if (RE_RENTANG_SUBTITEL.test(barisDenganOffset[i]!.teks.trim())) {
      indeksRentang.push(i);
    }
  }

  if (indeksRentang.length === 0) {
    return { cocok: false, segments: [] };
  }

  const segmen: SegmenTerurai[] = [];

  for (let k = 0; k < indeksRentang.length; k += 1) {
    const idxWaktu = indeksRentang[k]!;
    const barisWaktu = barisDenganOffset[idxWaktu]!;
    const matchWaktu = RE_RENTANG_SUBTITEL.exec(barisWaktu.teks.trim());
    if (!matchWaktu) continue;

    const startMs = hitungMs(matchWaktu[1], matchWaktu[2]!, matchWaktu[3]!, matchWaktu[4]!);
    const endMs = hitungMs(matchWaktu[5], matchWaktu[6]!, matchWaktu[7]!, matchWaktu[8]!);

    const batasBawah =
      k + 1 < indeksRentang.length ? indeksRentang[k + 1]! : barisDenganOffset.length;
    const barisIsi: Array<{ teks: string; offsetStart: number; offsetEnd: number }> = [];

    for (let j = idxWaktu + 1; j < batasBawah; j += 1) {
      const kandidat = barisDenganOffset[j]!;
      const teksTrim = kandidat.teks.trim();
      if (!teksTrim) {
        if (barisIsi.length > 0) break;
        continue;
      }
      // Jangan serap angka urut cue SRT milik blok berikutnya.
      if (j + 1 === batasBawah && /^\d+$/.test(teksTrim)) {
        break;
      }
      barisIsi.push(kandidat);
    }

    if (barisIsi.length === 0) continue;

    const gabunganMentah = barisIsi.map((b) => b.teks.trim()).join(' ');
    const { speaker, teks } = ekstrakPembicaraTeks(gabunganMentah);
    if (!teks) continue;

    segmen.push({
      idx: segmen.length + 1,
      speaker_label: speaker,
      is_phone_label: apakahLabelNomorTelepon(speaker),
      ts: null,
      start_ms: startMs,
      end_ms: endMs,
      text: teks,
      offset_start: barisIsi[0]!.offsetStart,
      offset_end: barisIsi[barisIsi.length - 1]!.offsetEnd,
    });
  }

  return { cocok: segmen.length > 0, segments: segmen };
}
