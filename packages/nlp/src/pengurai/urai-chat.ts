import { apakahLabelNomorTelepon } from './deteksi-nomor.js';
import type { SegmenTerurai } from './tipe-pengurai.js';
import { konversiAmPm, konversiLokalKeIsoUtc, perluasTahunDuaDigit } from './urai-waktu.js';

interface HeaderTercocok {
  p1: number;
  p2: number;
  tahun: number;
  jam: number;
  menit: number;
  detik: number;
  ampm?: string;
  isi: string;
  speaker: string | null;
  adalahBarisSistem: boolean;
}

// Pola berwaktu linear (tanpa quantifier bersarang):
// Android: "14/12/26 09.15 - Dina: pesan" atau "14/12/2026, 09:15 AM - Dina: pesan"
const RE_ANDROID_HEADER =
  /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4}),? (\d{1,2})[.:](\d{2})(?: (AM|PM|am|pm))? - (.+)$/;

// iOS: "[14/12/26, 09.15.20] Dina: pesan" atau "[14/12/2026, 9:15:20 AM] Dina: pesan"
const RE_IOS_HEADER =
  /^\[(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4}),? (\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?(?: (AM|PM|am|pm))?\] (.+)$/;

const FRASA_SISTEM_CHAT = [
  'messages and calls are end-to-end encrypted',
  'pesan dan panggilan terenkripsi secara end-to-end',
  'pesan dan panggilan dienkripsi secara ujung-ke-ujung',
  'anda mengubah subjek',
  'mengubah subjek menjadi',
  'mengubah ikon grup',
  'menambahkan anda',
  'anda menambahkan',
  'membuat grup',
  'keluar dari grup',
  'left the group',
  'changed the subject',
  'changed this group',
  'created group',
];

const ISI_MEDIA_TERHAPUS = new Set([
  '<media omitted>',
  '<media tidak disertakan>',
  'image omitted',
  'video omitted',
  'audio omitted',
  'sticker omitted',
  'document omitted',
  'this message was deleted',
  'you deleted this message',
  'pesan ini dihapus',
  'anda menghapus pesan ini',
]);

function pisahPembicaraDariSisa(sisa: string): { speaker: string | null; isi: string } {
  const idxTitikDua = sisa.indexOf(': ');
  if (idxTitikDua > 0 && idxTitikDua <= 64) {
    const calonSpeaker = sisa.slice(0, idxTitikDua).trim();
    const isi = sisa.slice(idxTitikDua + 2).trim();
    if (calonSpeaker.length > 0) {
      return { speaker: calonSpeaker, isi };
    }
  }
  return { speaker: null, isi: sisa.trim() };
}

function apakahBarisSistemAtauLampiran(speaker: string | null, isi: string): boolean {
  const teksUntukCek = (speaker === null ? isi : `${speaker}: ${isi}`).trim().toLowerCase();
  if (!teksUntukCek) return true;
  if (ISI_MEDIA_TERHAPUS.has(isi.trim().toLowerCase())) return true;
  if (
    isi.toLowerCase().includes('(file terlampir)') ||
    isi.toLowerCase().includes('(file attached)')
  ) {
    return true;
  }
  if (speaker === null) {
    return FRASA_SISTEM_CHAT.some((frasa) => teksUntukCek.includes(frasa));
  }
  return false;
}

function cocokkanHeaderChat(barisBersih: string): HeaderTercocok | null {
  const barisTanpaBidi = barisBersih.replace(/^\u200e+/, '');
  const mIos = RE_IOS_HEADER.exec(barisTanpaBidi);
  if (mIos) {
    const { speaker, isi } = pisahPembicaraDariSisa(mIos[8]!);
    return {
      p1: Number(mIos[1]),
      p2: Number(mIos[2]),
      tahun: perluasTahunDuaDigit(Number(mIos[3]), mIos[3]!),
      jam: Number(mIos[4]),
      menit: Number(mIos[5]),
      detik: mIos[6] ? Number(mIos[6]) : 0,
      ampm: mIos[7],
      speaker,
      isi,
      adalahBarisSistem: apakahBarisSistemAtauLampiran(speaker, isi),
    };
  }

  const mAndroid = RE_ANDROID_HEADER.exec(barisTanpaBidi);
  if (mAndroid) {
    const { speaker, isi } = pisahPembicaraDariSisa(mAndroid[7]!);
    return {
      p1: Number(mAndroid[1]),
      p2: Number(mAndroid[2]),
      tahun: perluasTahunDuaDigit(Number(mAndroid[3]), mAndroid[3]!),
      jam: Number(mAndroid[4]),
      menit: Number(mAndroid[5]),
      detik: 0,
      ampm: mAndroid[6],
      speaker,
      isi,
      adalahBarisSistem: apakahBarisSistemAtauLampiran(speaker, isi),
    };
  }

  return null;
}

function tentukanUrutanHariBulan(headers: HeaderTercocok[]): 'dd_mm' | 'mm_dd' {
  for (const h of headers) {
    if (h.p1 > 12) return 'dd_mm';
    if (h.p2 > 12) return 'mm_dd';
  }
  return 'dd_mm';
}

export interface HasilUraiChat {
  cocok: boolean;
  segments: SegmenTerurai[];
  filteredSystemCount: number;
}

/**
 * Menguraikan ekspor chat WhatsApp (Android/iOS) termasuk pesan multibaris dan filter baris sistem.
 */
export function cobaUraiChatBertimestamp(
  barisDenganOffset: Array<{ teks: string; offsetStart: number; offsetEnd: number }>,
  tz: string,
): HasilUraiChat {
  const sampelAwal = barisDenganOffset.filter((b) => b.teks.trim().length > 0).slice(0, 20);
  if (sampelAwal.length === 0) {
    return { cocok: false, segments: [], filteredSystemCount: 0 };
  }

  let jumlahCocokSampel = 0;
  let totalHeaderSemuaBaris = 0;
  const semuaHeader: HeaderTercocok[] = [];

  for (let i = 0; i < barisDenganOffset.length; i += 1) {
    const baris = barisDenganOffset[i]!;
    const h = cocokkanHeaderChat(baris.teks.trim());
    if (h) {
      totalHeaderSemuaBaris += 1;
      semuaHeader.push(h);
      if (i < 25) {
        jumlahCocokSampel += 1;
      }
    }
  }

  const rasioSampel = jumlahCocokSampel / Math.max(1, sampelAwal.length);
  // Terima jika ≥ 40% baris awal ber-header chat, atau minimal ada 2 pesan chat valid (aman untuk pesan multibaris panjang).
  if (rasioSampel < 0.4 && totalHeaderSemuaBaris < 2) {
    return { cocok: false, segments: [], filteredSystemCount: 0 };
  }

  const urutan = tentukanUrutanHariBulan(semuaHeader);
  const segmen: SegmenTerurai[] = [];
  let dilewatiSistem = 0;
  let abaikanLanjutanSistem = false;

  for (const item of barisDenganOffset) {
    const trimmed = item.teks.trim();
    const header = trimmed ? cocokkanHeaderChat(trimmed) : null;

    if (header) {
      if (header.adalahBarisSistem) {
        dilewatiSistem += 1;
        abaikanLanjutanSistem = true;
        continue;
      }
      abaikanLanjutanSistem = false;

      const hari = urutan === 'dd_mm' ? header.p1 : header.p2;
      const bulan = urutan === 'dd_mm' ? header.p2 : header.p1;
      const jam24 = konversiAmPm(header.jam, header.ampm);
      const ts = konversiLokalKeIsoUtc({
        tahun: header.tahun,
        bulan,
        hari,
        jam: jam24,
        menit: header.menit,
        detik: header.detik,
        tz,
      });

      const speaker = header.speaker;
      segmen.push({
        idx: segmen.length + 1,
        speaker_label: speaker,
        is_phone_label: apakahLabelNomorTelepon(speaker),
        ts,
        start_ms: null,
        end_ms: null,
        text: header.isi,
        offset_start: item.offsetStart,
        offset_end: item.offsetEnd,
      });
      continue;
    }

    if (!trimmed) {
      continue;
    }

    if (abaikanLanjutanSistem) {
      continue;
    }

    const terakhir = segmen[segmen.length - 1];
    if (terakhir) {
      terakhir.text = `${terakhir.text}\n${trimmed}`;
      terakhir.offset_end = item.offsetEnd;
    } else {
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
  }

  return {
    cocok: segmen.length > 0,
    segments: segmen,
    filteredSystemCount: dilewatiSistem,
  };
}
