import { BATAS_BARIS_TEKS, BATAS_UKURAN_TEKS_BYTE, type SegmenTranskripStt } from '@notula/shared';
import { apakahLabelNomorTelepon } from './deteksi-nomor.js';
import {
  GalatUraiSumber,
  type HasilUraiSumber,
  type MasukanUraiSumber,
  type SegmenTerurai,
} from './tipe-pengurai.js';
import { cobaUraiChatBertimestamp } from './urai-chat.js';
import { cobaUraiSubtitel } from './urai-subtitel.js';

interface BarisDenganOffset {
  teks: string;
  offsetStart: number;
  offsetEnd: number;
}

const PENANDA_CATATAN_BUKAN_PEMBICARA = new Set([
  'catatan',
  'info',
  'nb',
  'fyi',
  'penting',
  'kesimpulan',
  'agenda',
  'topik',
  'tanggal',
  'waktu',
  'tempat',
  'peserta',
  'link',
  'http',
  'https',
]);

function pecahBarisDenganOffset(teksNormal: string): BarisDenganOffset[] {
  const hasil: BarisDenganOffset[] = [];
  let posisi = 0;
  while (posisi <= teksNormal.length) {
    const idxNl = teksNormal.indexOf('\n', posisi);
    if (idxNl === -1) {
      hasil.push({
        teks: teksNormal.slice(posisi),
        offsetStart: posisi,
        offsetEnd: teksNormal.length,
      });
      break;
    }
    hasil.push({
      teks: teksNormal.slice(posisi, idxNl),
      offsetStart: posisi,
      offsetEnd: idxNl,
    });
    posisi = idxNl + 1;
    if (posisi === teksNormal.length) {
      break;
    }
  }
  return hasil;
}

function cocokkanDialogPolos(barisTrim: string): { speaker: string; isi: string } | null {
  const idxTitikDua = barisTrim.indexOf(': ');
  if (idxTitikDua <= 0 || idxTitikDua > 45) return null;

  const calonSpeaker = barisTrim.slice(0, idxTitikDua).trim();
  const isi = barisTrim.slice(idxTitikDua + 2).trim();
  if (!calonSpeaker || !isi) return null;

  const speakerKecil = calonSpeaker.toLowerCase();
  if (PENANDA_CATATAN_BUKAN_PEMBICARA.has(speakerKecil)) return null;
  if (calonSpeaker.includes('http://') || calonSpeaker.includes('https://')) return null;

  // Batasi jumlah kata nama pembicara agar kalimat panjang bertitik dua tidak keliru dianggap nama.
  const jumlahKata = calonSpeaker.split(/\s+/).length;
  if (jumlahKata > 4) return null;

  return { speaker: calonSpeaker, isi };
}

function uraiDialogPolos(barisDenganOffset: BarisDenganOffset[]): SegmenTerurai[] | null {
  const nonKosong = barisDenganOffset.filter((b) => b.teks.trim().length > 0);
  if (nonKosong.length < 2) return null;

  let jumlahCocok = 0;
  for (const item of nonKosong) {
    if (cocokkanDialogPolos(item.teks.trim())) {
      jumlahCocok += 1;
    }
  }

  if (jumlahCocok / nonKosong.length < 0.6) {
    return null;
  }

  const segmen: SegmenTerurai[] = [];
  for (const item of barisDenganOffset) {
    const trimmed = item.teks.trim();
    if (!trimmed) continue;

    const dialog = cocokkanDialogPolos(trimmed);
    if (dialog) {
      segmen.push({
        idx: segmen.length + 1,
        speaker_label: dialog.speaker,
        is_phone_label: apakahLabelNomorTelepon(dialog.speaker),
        ts: null,
        start_ms: null,
        end_ms: null,
        text: dialog.isi,
        offset_start: item.offsetStart,
        offset_end: item.offsetEnd,
      });
    } else if (segmen.length > 0) {
      const terakhir = segmen[segmen.length - 1]!;
      terakhir.text = `${terakhir.text}\n${trimmed}`;
      terakhir.offset_end = item.offsetEnd;
    } else {
      segmen.push({
        idx: 1,
        speaker_label: null,
        is_phone_label: false,
        ts: null,
        start_ms: null,
        end_ms: null,
        text: trimmed,
        offset_start: item.offsetStart,
        offset_end: item.offsetEnd,
      });
    }
  }

  return segmen;
}

function uraiTeksBebas(barisDenganOffset: BarisDenganOffset[]): SegmenTerurai[] {
  const nonKosong = barisDenganOffset.filter((b) => b.teks.trim().length > 0);
  const segmen: SegmenTerurai[] = [];

  for (const item of nonKosong) {
    const trimmed = item.teks.trim();
    segmen.push({
      idx: segmen.length + 1,
      speaker_label: null,
      is_phone_label: false,
      ts: null,
      start_ms: null,
      end_ms: null,
      text: trimmed,
      offset_start: item.offsetStart,
      offset_end: item.offsetEnd,
    });
  }

  return segmen;
}

function konversiPreparsed(preparsed: SegmenTranskripStt[], teksNormal: string): SegmenTerurai[] {
  let kursor = 0;
  return preparsed
    .map((item, i) => {
      const teks = item.text.trim();
      const idx = teksNormal.indexOf(teks, kursor);
      const offsetStart = idx >= 0 ? idx : kursor;
      const offsetEnd = offsetStart + teks.length;
      if (idx >= 0) {
        kursor = offsetEnd;
      }
      const speaker = item.speaker_label?.trim() || null;
      return {
        idx: i + 1,
        speaker_label: speaker,
        is_phone_label: apakahLabelNomorTelepon(speaker),
        ts: null,
        start_ms: item.start_ms,
        end_ms: item.end_ms,
        text: teks,
        offset_start: offsetStart,
        offset_end: offsetEnd,
      };
    })
    .filter((s) => s.text.length > 0);
}

function potongBerdasarkanPenandaPercakapan(
  barisDenganOffset: BarisDenganOffset[],
): BarisDenganOffset[] {
  let indeksMulai = 0;
  let indeksAkhir = barisDenganOffset.length;

  for (let i = 0; i < barisDenganOffset.length; i += 1) {
    const kecil = barisDenganOffset[i]!.teks.toLowerCase();
    if (kecil.includes('memulai percakapan')) {
      indeksMulai = i + 1;
      break;
    }
  }

  for (let i = indeksMulai; i < barisDenganOffset.length; i += 1) {
    const kecil = barisDenganOffset[i]!.teks.toLowerCase();
    if (kecil.includes('akhiri percakapan')) {
      indeksAkhir = i;
      break;
    }
  }

  const hasil = barisDenganOffset.slice(indeksMulai, indeksAkhir);
  return hasil.length > 0 ? hasil : barisDenganOffset;
}

/**
 * Menguraikan masukan Teks atau hasil transkrip Audio dengan deteksi struktur otomatis
 * (tanpa pilihan format manual di UI), disertai batas ukuran dan baris aman anti-ReDoS.
 */
export function parseSource(masukan: MasukanUraiSumber): HasilUraiSumber {
  const maxBytes = masukan.maxBytes ?? BATAS_UKURAN_TEKS_BYTE;
  const maxLines = masukan.maxLines ?? BATAS_BARIS_TEKS;
  const tz = masukan.tz ?? 'Asia/Jakarta';
  const singleSpeakerOwner = Boolean(masukan.singleSpeakerOwner);

  const ukuranByte = new TextEncoder().encode(masukan.rawText).length;
  if (ukuranByte > maxBytes) {
    throw new GalatUraiSumber(
      'UKURAN_MELEBIHI_BATAS',
      `Ukuran teks melebihi batas maksimal ${Math.round(maxBytes / 1024)} KB.`,
    );
  }

  const teksNormal = masukan.rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (teksNormal.trim().length === 0) {
    throw new GalatUraiSumber('TEKS_KOSONG', 'Isi teks atau transkrip tidak boleh kosong.');
  }

  const semuaBaris = pecahBarisDenganOffset(teksNormal);
  if (semuaBaris.length > maxLines) {
    throw new GalatUraiSumber(
      'BARIS_MELEBIHI_BATAS',
      `Jumlah baris melebihi batas maksimal ${maxLines.toLocaleString('id-ID')} baris.`,
    );
  }

  const barisDenganOffset = potongBerdasarkanPenandaPercakapan(semuaBaris);

  let detectedFormat: HasilUraiSumber['detected_format'] = 'free_text';
  let segments: SegmenTerurai[] = [];
  let filteredSystemCount = 0;

  if (masukan.preparsedSegments && masukan.preparsedSegments.length > 0) {
    detectedFormat = 'transcript_timestamp';
    segments = konversiPreparsed(masukan.preparsedSegments, teksNormal);
  } else {
    const hasilSubtitel = cobaUraiSubtitel(barisDenganOffset);
    if (hasilSubtitel.cocok) {
      detectedFormat = 'transcript_timestamp';
      segments = hasilSubtitel.segments;
    } else {
      const hasilChat = cobaUraiChatBertimestamp(barisDenganOffset, tz);
      if (hasilChat.cocok) {
        detectedFormat = 'chat_timestamp';
        segments = hasilChat.segments;
        filteredSystemCount = hasilChat.filteredSystemCount;
      } else {
        const hasilDialog = uraiDialogPolos(barisDenganOffset);
        if (hasilDialog && hasilDialog.length > 0) {
          detectedFormat = 'plain_dialog';
          segments = hasilDialog;
        } else {
          detectedFormat = 'free_text';
          segments = uraiTeksBebas(barisDenganOffset);
        }
      }
    }
  }

  // Untuk audio tanpa diarisasi pembicara, has_speakers bernilai false (kecuali ada pemisah pembicara eksplisit).
  const jumlahPunyaPembicara = segments.filter((s) => Boolean(s.speaker_label)).length;
  const hasSpeakers =
    masukan.type === 'audio'
      ? jumlahPunyaPembicara > 0 && segments.length > 0
      : jumlahPunyaPembicara > 0;

  const pesertaSet = new Set<string>();
  for (const s of segments) {
    if (s.speaker_label && !s.is_phone_label) {
      pesertaSet.add(s.speaker_label);
    }
  }

  return {
    detected_format: detectedFormat,
    has_speakers: hasSpeakers,
    single_speaker_owner: singleSpeakerOwner,
    participants: Array.from(pesertaSet),
    filtered_system_count: filteredSystemCount,
    line_count: barisDenganOffset.length,
    segments,
  };
}
