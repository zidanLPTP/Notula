import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import type { HasilUraiSumber, SegmenTerurai } from '../pengurai/tipe-pengurai.js';
import { normalize } from './normalisasi.js';
import { resolveDates } from './tanggal.js';

const RE_BELUM_PASTI =
  /\b(?:belum\s+pasti|belum\s+ada\s+kepastian|tunggu\s+info|belum\s+tahu|kurang\s+tahu|entah)\b/i;

const RE_PENANDA_PENGAMBILALIHAN =
  /\b(?:biar\s+(?:aku|saya|gw|gue)|(?:aku|saya|gw|gue)\s+(?:yang|yg)\s+(?:pegang|urus|kerjakan|kerjain|ambil|gantiin|bikin|buat)|siap\s+nanti\s+(?:aku|saya))\b/i;

const RE_PENANDA_JAWABAN_RALAT =
  /\b(?:ralat|koreksi|revisi|digeser|dipindah|ganti\s+jadi|ubah\s+jadi|tunda\s+ke|ditunda|bukan\s+[^,.!?]{1,20}\s+tapi|kunci\s+di|wajib\s+pakai|maksimal\s+\d|minimal\s+\d|utamakan)\b/i;

function selisihMenitAman(tsA: string | null, tsB: string | null): number | null {
  if (!tsA || !tsB) return null;
  const a = new Date(tsA).getTime();
  const b = new Date(tsB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return (b - a) / 60_000;
}

function tokenTopik(teksNorm: string, stopwords: Set<string>): Set<string> {
  const hasil = new Set<string>();
  for (const t of teksNorm.match(/[a-z0-9]{4,}/g) ?? []) {
    if (!stopwords.has(t)) hasil.add(t);
  }
  return hasil;
}

function hitungOverlapTopik(a: Set<string>, b: Set<string>): number {
  let n = 0;
  for (const x of a) {
    if (b.has(x)) n += 1;
  }
  return n;
}

/**
 * Menentukan apakah sebuah pertanyaan mungkin sudah terjawab oleh pembicara lain
 * pada 1–5 segmen berikutnya (selisih waktu <= 15 menit bila tersedia).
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

  const stopwords = new Set(aturan.stopwords);
  const topikA = tokenTopik(teksPertanyaanNorm, stopwords);
  const adalahTanyaWaktu = aturan.penanda.pertanyaan_waktu.some((p) =>
    teksPertanyaanNorm.includes(p),
  );
  const adalahTanyaOrang = aturan.penanda.pertanyaan_orang.some((p) =>
    new RegExp(`\\b${p}\\b`).test(teksPertanyaanNorm),
  );

  for (let offset = 1; offset <= 5; offset += 1) {
    const segB = parsed.segments[indeksSegmen + offset];
    if (!segB) break;

    const pembicaraB = segB.speaker_label?.trim().toLowerCase();
    if (!pembicaraB || pembicaraB === pembicaraA) continue;

    const selisihMenit = selisihMenitAman(segmenAsal.ts, segB.ts);
    if (selisihMenit !== null && (selisihMenit < 0 || selisihMenit > 15)) {
      break;
    }

    // Jangan anggap pertanyaan balik atau jawaban "belum pasti" sebagai terjawab
    if (segB.text.trim().endsWith('?')) continue;

    const normB = normalize(segB.text, aturan);
    const teksB = normB.ternormalisasi;
    if (RE_BELUM_PASTI.test(teksB)) return false;

    // 1. Mengandung penanda keputusan atau ralat/spesifikasi akhir
    if (
      aturan.penanda.keputusan.some((p) => teksB.includes(p)) ||
      RE_PENANDA_JAWABAN_RALAT.test(teksB)
    ) {
      return true;
    }

    // 2. Pengambilalihan tugas oleh anggota lain ("biar aku yang pegang...")
    if (RE_PENANDA_PENGAMBILALIHAN.test(teksB)) {
      return true;
    }

    // 3. Pertanyaan waktu & segmen B memuat tanggal atau jam teresolusi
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

    // 4. Pertanyaan orang ("siapa") & segmen B memuat @mention, nama umum, atau sapaan nama
    if (adalahTanyaOrang) {
      if (/@[a-z0-9._-]+/.test(teksB)) return true;
      if (aturan.nama_umum.some((n) => new RegExp(`\\b${n}\\b`).test(teksB))) return true;
      if (/\b(?:pak|bu|mas|mba|mbak|kak|bang)\s+[a-z]{2,15}\b/.test(teksB)) return true;
    }

    // 5. Segmen B memiliki overlap topik kuat (>= 2 token kunci non-stopword)
    if (topikA.size >= 2) {
      const topikB = tokenTopik(teksB, stopwords);
      if (hitungOverlapTopik(topikA, topikB) >= 2) {
        return true;
      }
    }

    // 6. Segmen B diawali kata jawaban langsung
    const kataPertamaB = teksB.replace(/^[^a-z0-9]+/, '').split(/\s+/)[0] ?? '';
    if (offset <= 3 && aturan.penanda.jawaban_langsung_awal.includes(kataPertamaB)) {
      return true;
    }
  }

  return false;
}
