import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';

export interface KalimatTersegmentasi {
  text: string;
  start: number;
  end: number;
}

function apakahDigit(ch: string | undefined): boolean {
  if (!ch) return false;
  const kode = ch.charCodeAt(0);
  return kode >= 48 && kode <= 57;
}

function pangkasDenganOffset(
  teks: string,
  start: number,
  end: number,
): KalimatTersegmentasi | null {
  let s = start;
  let e = end;
  while (s < e && /\s/.test(teks[s]!)) s += 1;
  while (e > s && /\s/.test(teks[e - 1]!)) e -= 1;
  if (s >= e) return null;
  return {
    text: teks.slice(s, e),
    start: s,
    end: e,
  };
}

function akhirAdalahSingkatanTitik(
  teks: string,
  awalSegmen: number,
  posisiTitik: number,
  singkatanTitikSet: Set<string>,
): boolean {
  const awalCek = Math.max(awalSegmen, posisiTitik - 12);
  const cuplikan = teks.slice(awalCek, posisiTitik + 1).toLowerCase();
  for (const singk of singkatanTitikSet) {
    if (cuplikan.endsWith(singk)) {
      const idxSebelum = cuplikan.length - singk.length - 1;
      if (idxSebelum < 0 || !/[a-z0-9]/i.test(cuplikan[idxSebelum]!)) {
        return true;
      }
    }
  }
  return false;
}

function apakahAwalButirAngka(teks: string, awalSegmen: number, posisiTitik: number): boolean {
  const potongan = teks.slice(awalSegmen, posisiTitik).trim();
  return /^\d{1,2}$/.test(potongan);
}

/**
 * Memecah teks segmen menjadi kalimat pada `. ! ? \n ;` dan butir daftar,
 * sambil menjaga singkatan bertitik (`tgl.`, `dr.`, `no.`), angka/jam (`10.00`), serta mempertahankan ucapan konfirmasi pendek.
 */
export function segmentasiKalimat(
  teksAsli: string,
  aturan: AturanBahasaId = ATURAN_ID,
): KalimatTersegmentasi[] {
  const singkatanSet = new Set(aturan.singkatan_titik.map((s) => s.toLowerCase()));
  const hasil: KalimatTersegmentasi[] = [];

  let awalSegmen = 0;
  let i = 0;

  while (i < teksAsli.length) {
    const ch = teksAsli[i]!;

    // 1. Pemecahan pada baris baru (\n)
    if (ch === '\n' || ch === '\r') {
      const potongan = pangkasDenganOffset(teksAsli, awalSegmen, i);
      if (potongan) hasil.push(potongan);
      if (ch === '\r' && teksAsli[i + 1] === '\n') i += 1;
      awalSegmen = i + 1;
      i += 1;
      continue;
    }

    // 2. Pemecahan pada butir daftar "- ", "• " setelah spasi/di awal baris
    if (
      (ch === '•' || (ch === '-' && teksAsli[i + 1] === ' ')) &&
      (i === awalSegmen || /\s/.test(teksAsli[i - 1]!))
    ) {
      const sebelum = pangkasDenganOffset(teksAsli, awalSegmen, i);
      if (sebelum) hasil.push(sebelum);
      awalSegmen = i;
      i += 1;
      continue;
    }

    // 3. Pemecahan pada tanda baca akhir kalimat (. ! ? ;)
    if (ch === '!' || ch === '?' || ch === ';') {
      // Gabungkan berulang ("!!", "?!")
      while (i + 1 < teksAsli.length && (teksAsli[i + 1] === '!' || teksAsli[i + 1] === '?')) {
        i += 1;
      }
      const potongan = pangkasDenganOffset(teksAsli, awalSegmen, i + 1);
      if (potongan) hasil.push(potongan);
      awalSegmen = i + 1;
      i += 1;
      continue;
    }

    if (ch === '.') {
      const sesudah = teksAsli[i + 1];
      const sebelum = teksAsli[i - 1];

      // Angka desimal / jam "10.00", "2.5"
      if (apakahDigit(sebelum) && apakahDigit(sesudah)) {
        i += 1;
        continue;
      }

      // Nomor urut daftar "1. Draf..." di awal segmen
      if (apakahAwalButirAngka(teksAsli, awalSegmen, i) && (sesudah === ' ' || sesudah === '\t')) {
        i += 1;
        continue;
      }

      // Singkatan bertitik (tgl., dr., no., dll.)
      if (akhirAdalahSingkatanTitik(teksAsli, awalSegmen, i, singkatanSet)) {
        i += 1;
        continue;
      }

      // Hanya pecah pada titik bila diikuti spasi/baris baru atau akhir teks (hindari domain/email/file.txt)
      if (sesudah === undefined || /\s/.test(sesudah)) {
        const potongan = pangkasDenganOffset(teksAsli, awalSegmen, i + 1);
        if (potongan) hasil.push(potongan);
        awalSegmen = i + 1;
      }
    }

    i += 1;
  }

  const sisa = pangkasDenganOffset(teksAsli, awalSegmen, teksAsli.length);
  if (sisa) {
    hasil.push(sisa);
  }

  return pecahKalimatMajemuk(hasil);
}

const RE_KONEKTOR_MAJEMUK =
  /,\s+(?=(?:dan\s+(?:kita\s+)?(?:sepakat|sepakati|diputuskan|fix|deal)|(?:sama|dan|terus)\s+(?:@[a-z0-9._-]+|[a-z]{3,15})\s+(?:tolong|minta|mohon|bikinin|buatkan|siapkan|cek|periksa|kirim|revisi|upload)))/i;

function pecahKalimatMajemuk(daftar: KalimatTersegmentasi[]): KalimatTersegmentasi[] {
  const keluaran: KalimatTersegmentasi[] = [];
  for (const kal of daftar) {
    const m = RE_KONEKTOR_MAJEMUK.exec(kal.text);
    if (m && m.index !== undefined && m.index >= 12 && kal.text.length - m.index - 1 >= 12) {
      const kiri = pangkasDenganOffset(kal.text, 0, m.index);
      const kanan = pangkasDenganOffset(kal.text, m.index + 1, kal.text.length);
      if (kiri) {
        keluaran.push({
          text: kiri.text,
          start: kal.start + kiri.start,
          end: kal.start + kiri.end,
        });
      }
      if (kanan) {
        keluaran.push({
          text: kanan.text,
          start: kal.start + kanan.start,
          end: kal.start + kanan.end,
        });
      }
      continue;
    }
    keluaran.push(kal);
  }
  return keluaran;
}
