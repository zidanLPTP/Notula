import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import type { HasilUraiSumber, SegmenTerurai } from '../pengurai/tipe-pengurai.js';
import { normalize } from './normalisasi.js';
import { resolveDates } from './tanggal.js';

function selisihMenitAman(tsA: string | null, tsB: string | null): number | null {
  if (!tsA || !tsB) return null;
  const a = new Date(tsA).getTime();
  const b = new Date(tsB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return (b - a) / 60_000;
}

/**
 * Menentukan apakah sebuah pertanyaan mungkin sudah terjawab oleh pembicara lain
 * pada 1–3 segmen berikutnya (selisih waktu <= 15 menit bila tersedia).
 * Aktif hanya saat `parsed.has_speakers === true` sesuai nlp-pipeline.md 6.1.
 */
export function cekPertanyaanTerjawab(params: {
  teksPertanyaanNorm: string;
  segmenAsal: SegmenTerurai;
  indeksSegmen: number;
  parsed: HasilUraiSumber;
  anchorFallbackIso: string;
  tz: string;
  aturan?: AturanBahasaId;
}): boolean {
  const {
    teksPertanyaanNorm,
    segmenAsal,
    indeksSegmen,
    parsed,
    anchorFallbackIso,
    tz,
    aturan = ATURAN_ID,
  } = params;

  if (!parsed.has_speakers) return false;
  const pembicaraA = segmenAsal.speaker_label?.trim().toLowerCase();
  if (!pembicaraA) return false;

  const adalahTanyaWaktu = aturan.penanda.pertanyaan_waktu.some((p) =>
    teksPertanyaanNorm.includes(p),
  );
  const adalahTanyaOrang = aturan.penanda.pertanyaan_orang.some((p) =>
    new RegExp(`\\b${p}\\b`).test(teksPertanyaanNorm),
  );

  for (let offset = 1; offset <= 3; offset += 1) {
    const segB = parsed.segments[indeksSegmen + offset];
    if (!segB) break;

    const pembicaraB = segB.speaker_label?.trim().toLowerCase();
    if (!pembicaraB || pembicaraB === pembicaraA) continue;

    const selisihMenit = selisihMenitAman(segmenAsal.ts, segB.ts);
    if (selisihMenit !== null && (selisihMenit < 0 || selisihMenit > 15)) {
      break;
    }

    const normB = normalize(segB.text, aturan);
    const teksB = normB.ternormalisasi;

    // 1. Mengandung penanda keputusan
    if (aturan.penanda.keputusan.some((p) => teksB.includes(p))) {
      return true;
    }

    // 2. Pertanyaan waktu & segmen B memuat tanggal atau jam teresolusi
    if (adalahTanyaWaktu) {
      const hasilTanggal = resolveDates(segB.text, {
        anchorIso: segB.ts ?? anchorFallbackIso,
        tz,
        aturan,
      });
      if (hasilTanggal?.resolved) {
        return true;
      }
    }

    // 3. Pertanyaan orang ("siapa") & segmen B memuat @mention, nama umum, atau sapaan nama
    if (adalahTanyaOrang) {
      if (/@[a-z0-9._-]+/.test(teksB)) return true;
      if (aturan.nama_umum.some((n) => new RegExp(`\\b${n}\\b`).test(teksB))) return true;
      if (/\b(?:pak|bu|mas|mba|mbak|kak|bang)\s+[a-z]{2,15}\b/.test(teksB)) return true;
    }

    // 4. Segmen B diawali kata jawaban langsung (ya/iya/sudah/belum/bisa/tidak/jadi/betul/oke/siap)
    const kataPertamaB = teksB.replace(/^[^a-z0-9]+/, '').split(/\s+/)[0] ?? '';
    if (aturan.penanda.jawaban_langsung_awal.includes(kataPertamaB)) {
      return true;
    }
  }

  return false;
}
