import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';

export interface HasilNormalisasi {
  asli: string;
  ternormalisasi: string;
  petaOffset: number[];
  petaAkhir: number[];
  orangPertamaTerdeteksi: boolean;
  konfirmasiEmojiTerdeteksi: boolean;
}

const KATA_ORANG_PERTAMA_ASLI = new Set(['aku', 'saya', 'sy', 'gue', 'gw', 'aq', 'ak']);

function apakahHurufAtauAngka(ch: string): boolean {
  const kode = ch.charCodeAt(0);
  return (
    (kode >= 48 && kode <= 57) ||
    (kode >= 65 && kode <= 90) ||
    (kode >= 97 && kode <= 122) ||
    kode === 95
  );
}

function ringkasHurufBerulang(kata: string): string {
  if (kata.length < 3) return kata;
  let hasil = '';
  let jumlahSama = 0;
  let sebelumnya = '';

  for (let i = 0; i < kata.length; i += 1) {
    const ch = kata[i]!;
    if (ch === sebelumnya) {
      jumlahSama += 1;
    } else {
      jumlahSama = 1;
      sebelumnya = ch;
    }
    if (jumlahSama <= 2) {
      hasil += ch;
    }
  }

  // Jika sebelumnya ada >= 3 huruf berturut-turut, ciutkan ganda berlebih menjadi 1 huruf ("siaaap" -> "siap").
  let hasilAkhir = '';
  let i = 0;
  while (i < kata.length) {
    const ch = kata[i]!;
    let j = i + 1;
    while (j < kata.length && kata[j] === ch) {
      j += 1;
    }
    if (j - i >= 3) {
      hasilAkhir += ch;
    } else {
      hasilAkhir += kata.slice(i, j);
    }
    i = j;
  }

  return hasilAkhir.length < hasil.length ? hasilAkhir : kata;
}

/**
 * Menormalkan teks Bahasa Indonesia secara linear O(n) sekaligus mempertahankan peta offset ke teks asli.
 */
export function normalize(teksAsli: string, aturan: AturanBahasaId = ATURAN_ID): HasilNormalisasi {
  const karakter: string[] = [];
  const petaOffset: number[] = [];
  const petaAkhir: number[] = [];
  let orangPertamaTerdeteksi = false;
  let konfirmasiEmojiTerdeteksi = false;

  const tambahFragmen = (teks: string, awalAsli: number, akhirAsli: number) => {
    for (let k = 0; k < teks.length; k += 1) {
      karakter.push(teks[k]!);
      petaOffset.push(awalAsli);
      petaAkhir.push(akhirAsli);
    }
  };

  const tambahSpasiJikaPerlu = (posisi: number) => {
    if (karakter.length > 0 && karakter[karakter.length - 1] !== ' ') {
      karakter.push(' ');
      petaOffset.push(posisi);
      petaAkhir.push(posisi + 1);
    }
  };

  const daftarEmoji = [...aturan.emoji_konfirmasi].sort((a, b) => b.length - a.length);
  let i = 0;

  while (i < teksAsli.length) {
    // 1. Cek emoji konfirmasi
    let emojiCocok: string | null = null;
    for (const emoji of daftarEmoji) {
      if (teksAsli.startsWith(emoji, i)) {
        emojiCocok = emoji;
        break;
      }
    }
    if (emojiCocok) {
      konfirmasiEmojiTerdeteksi = true;
      tambahSpasiJikaPerlu(i);
      tambahFragmen('__konfirmasi__', i, i + emojiCocok.length);
      i += emojiCocok.length;
      if (i < teksAsli.length) {
        tambahSpasiJikaPerlu(i);
      }
      continue;
    }

    const ch = teksAsli[i]!;

    // 2. Rapikan spasi/baris baru berlebih
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\u00A0') {
      tambahSpasiJikaPerlu(i);
      i += 1;
      continue;
    }

    // 3. Token kata alfanumerik
    if (apakahHurufAtauAngka(ch)) {
      let j = i + 1;
      while (j < teksAsli.length && apakahHurufAtauAngka(teksAsli[j]!)) {
        j += 1;
      }
      const kataKecil = teksAsli.slice(i, j).toLowerCase();
      if (KATA_ORANG_PERTAMA_ASLI.has(kataKecil)) {
        orangPertamaTerdeteksi = true;
      }

      let kataNorm = aturan.huruf_berulang[kataKecil] ?? ringkasHurufBerulang(kataKecil);
      if (aturan.singkatan[kataNorm]) {
        kataNorm = aturan.singkatan[kataNorm]!;
      }

      tambahFragmen(kataNorm, i, j);
      i = j;
      continue;
    }

    // 4. Tanda baca lain dipertahankan dalam huruf kecil
    tambahFragmen(ch.toLowerCase(), i, i + 1);
    i += 1;
  }

  while (karakter.length > 0 && karakter[karakter.length - 1] === ' ') {
    karakter.pop();
    petaOffset.pop();
    petaAkhir.pop();
  }

  return {
    asli: teksAsli,
    ternormalisasi: karakter.join(''),
    petaOffset,
    petaAkhir,
    orangPertamaTerdeteksi,
    konfirmasiEmojiTerdeteksi,
  };
}

/**
 * Memetakan rentang indeks hasil normalisasi [normStart, normEnd) kembali ke rentang teks asli [start, end).
 */
export function petakanRentangKeAsli(
  hasil: HasilNormalisasi,
  normStart: number,
  normEnd: number,
): { start: number; end: number } {
  if (hasil.petaOffset.length === 0 || normEnd <= normStart) {
    return { start: 0, end: hasil.asli.length };
  }
  const idxAwal = Math.max(0, Math.min(normStart, hasil.petaOffset.length - 1));
  const idxAkhir = Math.max(idxAwal, Math.min(normEnd - 1, hasil.petaAkhir.length - 1));
  const start = hasil.petaOffset[idxAwal] ?? 0;
  const end = hasil.petaAkhir[idxAkhir] ?? hasil.asli.length;
  return { start, end: Math.max(start, end) };
}
