import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import type { HasilUraiSumber, SegmenTerurai } from '../pengurai/tipe-pengurai.js';
import type { ModeDokumen } from './mode-dokumen.js';
import type { HasilNormalisasi } from './normalisasi.js';
import type { HasilResolusiPj, KonteksEkstraksi, OrangKonteks } from './tipe-ekstraksi.js';

const KATA_TERLARANG_PJ_MONOLOG = new Set([
  'bintang',
  'bagus',
  'pergantian',
  'next',
  'kak',
  'mas',
  'mba',
  'mbak',
  'guys',
  'ges',
  'teman',
  'temen',
  'peserta',
  'tim',
  'panitia',
  'cohort',
  'fasilitator',
  'fasil',
  'advisor',
  'mentor',
  'leader',
  'anggota',
  'admin',
  'moderator',
  'host',
  'speaker',
  'narasumber',
  'pembicara',
  'slide',
  'materi',
  'sesi',
  'link',
  'form',
  'zoom',
  'discord',
  'youtube',
  'email',
  'sheet',
  'tracker',
  'dashboard',
  'absen',
  'presensi',
  'feedback',
  'challenge',
  'pemenang',
  'juara',
  'karya',
  'selamat',
  'terima',
  'kasih',
  'aman',
  'mantap',
  'keren',
]);

const RE_PERKENALAN_ATAU_PEMENANG =
  /\b(?:nama\s+(?:aku|saya)|perkenalkan|panggil\s+(?:aku|saya)|selamat\s+(?:kepada|buat|untuk)|pemenang|juara|dimulai\s+dari|ditemani\s+oleh|disampaikan\s+oleh)\b/i;

function jarakLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 1) return 2;

  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prevDiag = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j]!;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j]! + 1, dp[j - 1]! + 1, prevDiag + cost);
      prevDiag = temp;
    }
  }
  return dp[b.length]!;
}

function kapitalisasiNama(nama: string): string {
  return nama
    .trim()
    .split(/\s+/)
    .map((bagian) =>
      bagian.length > 0 ? bagian[0]!.toUpperCase() + bagian.slice(1).toLowerCase() : bagian,
    )
    .join(' ');
}

interface CacheAturanPj {
  stopwords: Set<string>;
  bukanNama: Set<string>;
  namaUmum: Set<string>;
  kelompok: Set<string>;
  gantiAmbigu: Set<string>;
  direktif: Set<string>;
  kataKerja: Set<string>;
  konfirmasiPendek: Set<string>;
  reDirektifNama: RegExp;
}

const CACHE_ATURAN_PJ = new WeakMap<AturanBahasaId, CacheAturanPj>();

function ambilCachePj(aturan: AturanBahasaId): CacheAturanPj {
  let c = CACHE_ATURAN_PJ.get(aturan);
  if (!c) {
    const daftarAksi = aturan.penanda.kata_kerja_perintah.join('|');
    c = {
      stopwords: new Set(aturan.stopwords),
      bukanNama: new Set(aturan.bukan_nama),
      namaUmum: new Set(aturan.nama_umum),
      kelompok: new Set(aturan.penanda.kata_kelompok_tanpa_pj),
      gantiAmbigu: new Set(aturan.penanda.kata_ganti_ambigu),
      direktif: new Set(aturan.penanda.direktif),
      kataKerja: new Set(aturan.penanda.kata_kerja_perintah),
      konfirmasiPendek: new Set(aturan.penanda.konfirmasi_pendek),
      reDirektifNama: new RegExp(
        `\\b(?:tolong|minta|mohon|harap|bantu)\\s+([a-z]{3,15})\\s+(?:${daftarAksi})\\b`,
      ),
    };
    CACHE_ATURAN_PJ.set(aturan, c);
  }
  return c;
}

function apakahKataTerlarangSebagaiNama(kata: string, aturan: AturanBahasaId): boolean {
  const k = kata.toLowerCase().trim();
  if (k.length < 2) return true;
  if (/^\d+$/.test(k)) return true;
  const cache = ambilCachePj(aturan);
  if (cache.stopwords.has(k)) return true;
  if (cache.bukanNama.has(k)) return true;
  if (cache.kelompok.has(k)) return true;
  if (cache.gantiAmbigu.has(k)) return true;
  if (cache.direktif.has(k)) return true;
  if (cache.kataKerja.has(k)) return true;
  if (aturan.hari_id[k] !== undefined || aturan.bulan_id[k] !== undefined) return true;
  return false;
}

function cocokanDenganDaftarOrang(token: string, people: OrangKonteks[]): OrangKonteks | null {
  const target = token.toLowerCase().replace(/^@/, '').trim();
  if (!target) return null;

  // 1. Cocok persis nama atau alias
  for (const orang of people) {
    const kandidat = [orang.displayName, ...(orang.aliases ?? [])];
    for (const k of kandidat) {
      const bersih = k.toLowerCase().replace(/^@/, '').trim();
      if (
        bersih === target ||
        (!apakahKataTerlarangSebagaiNama(target, ATURAN_ID) &&
          bersih.split(/\s+/).includes(target))
      ) {
        return orang;
      }
    }
  }

  // 2. Toleransi salah ketik 1 huruf untuk panjang >= 4
  if (target.length >= 4) {
    for (const orang of people) {
      const kandidat = [orang.displayName, ...(orang.aliases ?? [])];
      for (const k of kandidat) {
        const bersih = k.toLowerCase().replace(/^@/, '').trim();
        for (const kata of bersih.split(/\s+/)) {
          if (kata.length >= 4 && jarakLevenshtein(target, kata) <= 1) {
            return orang;
          }
        }
      }
    }
  }

  return null;
}

export function ekstrakDaftarPembicaraPercakapan(parsed: HasilUraiSumber): Set<string> {
  const hasil = new Set<string>();
  for (const s of parsed.segments) {
    if (s.speaker_label && !s.is_phone_label) {
      const pertama = s.speaker_label.trim().split(/\s+/)[0]?.toLowerCase();
      if (pertama) hasil.add(pertama);
      hasil.add(s.speaker_label.trim().toLowerCase());
    }
  }
  return hasil;
}

function apakahHanyaObjekPreposisi(teksNorm: string, frasaNama: string): boolean {
  const escaped = frasaNama.toLowerCase().trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!escaped) return false;
  const reNama = new RegExp(`\\b${escaped}\\b`, 'g');
  let adaCocok = false;
  for (const m of teksNorm.matchAll(reNama)) {
    adaCocok = true;
    const idx = m.index ?? 0;
    const sebelum = teksNorm.slice(Math.max(0, idx - 28), idx);
    const sesudah = teksNorm.slice(idx + frasaNama.length, idx + frasaNama.length + 28);
    const dariPreposisi =
      /\b(?:ke|sama|untuk|buat|dengan|dari|kepada|hubungi|kontak|cc|email|wa|chat)\s+(?:(?:pak|bu|ibu|bapak|mas|mba|mbak|kak|bang)\s+)?$/i.test(
        sebelum,
      );
    const nempelKontak =
      /^\s*(?:di|via|ke)?\s*(?:\+?\d[\d\s-]{6,}|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/i.test(
        sesudah,
      );
    if (!dariPreposisi && !nempelKontak) {
      return false;
    }
  }
  return adaCocok;
}

function cariKandidatColdStartDalamKalimat(
  teksNorm: string,
  pembicaraPercakapan: Set<string>,
  aturan: AturanBahasaId,
  abaikanObjekPreposisi: boolean,
): { nama: string; dariSapaanAtauPosisi: boolean } | null {
  const cache = ambilCachePj(aturan);
  const kataKata = teksNorm.match(/[a-z]{2,15}/g) ?? [];

  // (a) Pola sapaan eksplisit: "pak hendra", "bu rina", "mas budi", "mbak dina", "kak tari"
  const mSapaan = /\b(pak|bu|ibu|bapak|mas|mba|mbak|kak|bang)\s+([a-z]{2,15})\b/.exec(teksNorm);
  if (mSapaan) {
    const sapaan = mSapaan[1]!;
    const nama = mSapaan[2]!;
    const namaLengkap = `${kapitalisasiNama(sapaan)} ${kapitalisasiNama(nama)}`;
    if (
      !apakahKataTerlarangSebagaiNama(nama, aturan) &&
      !(abaikanObjekPreposisi && apakahHanyaObjekPreposisi(teksNorm, namaLengkap))
    ) {
      return {
        nama: namaLengkap,
        dariSapaanAtauPosisi: true,
      };
    }
  }

  // (b) Pola posisional awal direktif: "dina tolong cek...", "budi siapkan..."
  const mAwal =
    /^([a-z]{3,15})\s+(?:tolong|minta|mohon|harap|bantu|cek|kirim|buat|siapkan|revisi|kumpulkan|perbarui)\b/.exec(
      teksNorm,
    );
  if (mAwal) {
    const calon = mAwal[1]!;
    if (!apakahKataTerlarangSebagaiNama(calon, aturan)) {
      return { nama: kapitalisasiNama(calon), dariSapaanAtauPosisi: true };
    }
  }

  // (c) Pola direktif diikuti nama sebelum kata kerja: "tolong sari perbarui...", "minta budi cek..."
  const mDirNama = cache.reDirektifNama.exec(teksNorm);
  if (mDirNama) {
    const calon = mDirNama[1]!;
    if (!apakahKataTerlarangSebagaiNama(calon, aturan)) {
      return { nama: kapitalisasiNama(calon), dariSapaanAtauPosisi: true };
    }
  }

  // (d) Cocok dengan pembicara lain di percakapan yang sama
  for (const kata of kataKata) {
    if (
      pembicaraPercakapan.has(kata) &&
      !apakahKataTerlarangSebagaiNama(kata, aturan) &&
      !(abaikanObjekPreposisi && apakahHanyaObjekPreposisi(teksNorm, kata))
    ) {
      return { nama: kapitalisasiNama(kata), dariSapaanAtauPosisi: false };
    }
  }

  // (e) Cocok dengan daftar nama panggilan umum Indonesia (rules/id.json -> nama_umum)
  for (const kata of kataKata) {
    if (
      cache.namaUmum.has(kata) &&
      !apakahKataTerlarangSebagaiNama(kata, aturan) &&
      !(abaikanObjekPreposisi && apakahHanyaObjekPreposisi(teksNorm, kata))
    ) {
      return { nama: kapitalisasiNama(kata), dariSapaanAtauPosisi: false };
    }
  }

  return null;
}

function selisihMenitAman(tsA: string | null, tsB: string | null): number | null {
  if (!tsA || !tsB) return null;
  const a = new Date(tsA).getTime();
  const b = new Date(tsB).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return (b - a) / 60_000;
}

function cariPenanggungJawabKonfirmasi(params: {
  segmenSaatIni: SegmenTerurai;
  indeksSegmen: number;
  parsed: HasilUraiSumber;
  people: OrangKonteks[];
  aturan: AturanBahasaId;
}): { personId?: string; name: string } | null {
  const { segmenSaatIni, indeksSegmen, parsed, people, aturan } = params;
  const pembicaraA = segmenSaatIni.speaker_label?.trim();
  if (!pembicaraA || segmenSaatIni.is_phone_label) return null;

  const konfirmasiSet = new Set(aturan.penanda.konfirmasi_pendek);

  for (let offset = 1; offset <= 3; offset += 1) {
    const berikut = parsed.segments[indeksSegmen + offset];
    if (!berikut) break;
    const pembicaraB = berikut.speaker_label?.trim();
    if (!pembicaraB || berikut.is_phone_label) continue;
    if (pembicaraB.toLowerCase() === pembicaraA.toLowerCase()) continue;

    const selisihMenit = selisihMenitAman(segmenSaatIni.ts, berikut.ts);
    if (selisihMenit !== null && (selisihMenit < 0 || selisihMenit > 15)) {
      break;
    }

    const teksKecil = berikut.text.trim().toLowerCase();
    const kataPertama =
      teksKecil
        .replace(/[!.,?]+/g, '')
        .trim()
        .split(/\s+/)[0] ?? '';
    const adaEmoji = aturan.emoji_konfirmasi.some((em) => berikut.text.includes(em));

    if (konfirmasiSet.has(kataPertama) || adaEmoji) {
      const orangCocok = cocokanDenganDaftarOrang(pembicaraB, people);
      return orangCocok
        ? { personId: orangCocok.id, name: orangCocok.displayName }
        : { name: pembicaraB };
    }
  }

  return null;
}

/**
 * Menentukan Penanggung Jawab (PJ) menggunakan urutan prioritas 1–6:
 * (1) @mention -> (2) nama/alias & cold-start case-insensitive -> (3) komitmen orang pertama (hanya jika hasSpeakers=true atau singleSpeakerOwner=true)
 * -> (4) pola konfirmasi pesan berikutnya (hanya jika hasSpeakers=true) -> (5) kata kelompok ("kita/tim") -> (6) tanpa PJ.
 */
function samarkanKontakUntukPj(teks: string): string {
  return teks
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, ' ')
    .replace(/(?:\+62|62|0)\d[\d\s-]{6,}\d/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveAssignee(params: {
  hasilNorm: HasilNormalisasi;
  segmenSaatIni: SegmenTerurai;
  indeksSegmen: number;
  parsed: HasilUraiSumber;
  konteks: KonteksEkstraksi;
  pembicaraPercakapan?: Set<string>;
  modeDokumen?: ModeDokumen;
}): HasilResolusiPj {
  const { hasilNorm, segmenSaatIni, indeksSegmen, parsed, konteks, modeDokumen } = params;
  const aturan = konteks.aturan ?? ATURAN_ID;
  const teksNorm = samarkanKontakUntukPj(hasilNorm.ternormalisasi);
  const people = konteks.people ?? [];
  const isMonolog = modeDokumen === 'monolog_webinar';

  // 1. @mention (hindari mencocokkan domain alamat email seperti panitia17an@contoh.id)
  const reMention = /(?<![a-z0-9._%+-])@([a-z0-9._-]{2,32})/g;
  for (const mMention of teksNorm.matchAll(reMention)) {
    const rawMention = mMention[1]!;
    const cocokOrang = cocokanDenganDaftarOrang(rawMention, people);
    if (cocokOrang) {
      return {
        assignee: {
          personId: cocokOrang.id,
          name: cocokOrang.displayName,
          reason: 'mention',
        },
        needsCheck: false,
      };
    }
    if (rawMention.includes('.')) {
      continue;
    }
    if (apakahKataTerlarangSebagaiNama(rawMention, aturan)) {
      continue;
    }
    return {
      assignee: {
        name: kapitalisasiNama(rawMention),
        reason: 'mention',
      },
      needsCheck: true,
    };
  }

  // 2a. Cocok nama/alias dari tabel people (termasuk toleransi 1 edit)
  const tokenKata = teksNorm.match(/[a-z]{2,20}/g) ?? [];
  for (const orang of people) {
    const semuaSebutan = [orang.displayName, ...(orang.aliases ?? [])];
    for (const sebutan of semuaSebutan) {
      const bersih = sebutan.toLowerCase().replace(/^@+/, '').trim();
      if (
        bersih.length >= 2 &&
        new RegExp(`\\b${bersih.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(teksNorm) &&
        !apakahHanyaObjekPreposisi(teksNorm, bersih)
      ) {
        return {
          assignee: {
            personId: orang.id,
            name: orang.displayName,
            reason: 'name',
          },
          needsCheck: false,
        };
      }
    }
  }
  for (const kata of tokenKata) {
    if (
      kata.length >= 4 &&
      !apakahKataTerlarangSebagaiNama(kata, aturan) &&
      !apakahHanyaObjekPreposisi(teksNorm, kata)
    ) {
      const mirip = cocokanDenganDaftarOrang(kata, people);
      if (mirip) {
        return {
          assignee: {
            personId: mirip.id,
            name: mirip.displayName,
            reason: 'name',
          },
          needsCheck: true,
        };
      }
    }
  }

  // 2b. Cold-start nama pada teks polos (selalu abaikan kata setelah preposisi objek ke/untuk/buat/dari)
  const pembicaraPercakapan =
    params.pembicaraPercakapan ?? ekstrakDaftarPembicaraPercakapan(parsed);
  const lewatiColdStartMonolog = isMonolog && RE_PERKENALAN_ATAU_PEMENANG.test(teksNorm);
  const kandidatColdStart = lewatiColdStartMonolog
    ? null
    : cariKandidatColdStartDalamKalimat(teksNorm, pembicaraPercakapan, aturan, true);
  if (kandidatColdStart) {
    const tokenKandidat = kandidatColdStart.nama.toLowerCase().split(/\s+/);
    const terlarangDiMonolog =
      isMonolog && tokenKandidat.some((t) => KATA_TERLARANG_PJ_MONOLOG.has(t));
    if (!terlarangDiMonolog) {
      return {
        assignee: {
          name: kandidatColdStart.nama,
          reason: 'candidate_name',
        },
        needsCheck: true,
      };
    }
  }

  // 3. Komitmen orang pertama ("aku yang", "biar aku", "saya akan", "aku kerjain")
  const adaPenandaKomitmen =
    aturan.penanda.komitmen.some((frasa) => teksNorm.includes(frasa)) ||
    (hasilNorm.orangPertamaTerdeteksi && /\b(aku|saya)\b/.test(teksNorm));

  if (adaPenandaKomitmen) {
    if (parsed.single_speaker_owner) {
      return {
        assignee: {
          name: konteks.ownerName?.trim() || 'Pemilik Proyek',
          reason: 'owner_voice_note',
        },
        needsCheck: false,
      };
    }

    if (parsed.has_speakers && segmenSaatIni.speaker_label && !segmenSaatIni.is_phone_label) {
      const cocokSpeaker = cocokanDenganDaftarOrang(segmenSaatIni.speaker_label, people);
      return {
        assignee: cocokSpeaker
          ? { personId: cocokSpeaker.id, name: cocokSpeaker.displayName, reason: 'commit' }
          : { name: segmenSaatIni.speaker_label, reason: 'commit' },
        needsCheck: false,
      };
    }
  }

  // 4. Pola konfirmasi di pesan berikutnya (hanya aktif saat has_speakers === true)
  if (parsed.has_speakers) {
    const konfirmasi = cariPenanggungJawabKonfirmasi({
      segmenSaatIni,
      indeksSegmen,
      parsed,
      people,
      aturan,
    });
    if (konfirmasi) {
      return {
        assignee: {
          ...(konfirmasi.personId ? { personId: konfirmasi.personId } : {}),
          name: konfirmasi.name,
          reason: 'ack',
        },
        needsCheck: false,
      };
    }
  }

  // 5. Kelompok ("kita/kalian/tim/semua") -> tanpa PJ
  const adalahKelompok = aturan.penanda.kata_kelompok_tanpa_pj.some((k) =>
    new RegExp(`\\b${k}\\b`).test(teksNorm),
  );
  if (adalahKelompok) {
    return {
      needsCheck: true,
      reasonNote: 'Kelompok atau bersama',
    };
  }

  // 6. Tanpa PJ -> jujur menandai alasan
  return {
    needsCheck: true,
    reasonNote: parsed.has_speakers ? 'Tanpa PJ jelas' : 'Tanpa pemisah pembicara',
  };
}
