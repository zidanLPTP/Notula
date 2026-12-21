import type { ItemKind } from '@notula/shared';
import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';

function hitungKata(teks: string): number {
  const bersih = teks.trim();
  if (!bersih) return 0;
  return bersih.split(/\s+/).length;
}

const RE_KATA_GANTUNG_AKHIR =
  /\s+(?:ke|di|dari|yang|yg|dan|atau|untuk|buat|dengan|sama|minggu|pekan|bulan|hari|tgl\.?|tanggal|paling\s+(?:telat|lambat))$/i;

function potongMaks80(teks: string): string {
  const rapi = teks.replace(/\s+/g, ' ').trim();
  if (rapi.length <= 80) return rapi;
  const potongan = rapi.slice(0, 80);
  const spasiTerakhir = potongan.lastIndexOf(' ');
  let hasil = spasiTerakhir >= 35 ? potongan.slice(0, spasiTerakhir).trim() : potongan.trim();
  while (hitungKata(hasil) > 3 && RE_KATA_GANTUNG_AKHIR.test(hasil)) {
    hasil = hasil.replace(RE_KATA_GANTUNG_AKHIR, '').trim();
  }
  return hasil;
}

function kapitalAwal(teks: string): string {
  if (!teks) return teks;
  return teks[0]!.toUpperCase() + teks.slice(1);
}

/**
 * Membangun judul ekstraktif ringkas (<= 80 karakter) dari kalimat sumber
 * sesuai aturan nlp-pipeline.md 11.
 */
export function buildTitle(params: {
  kalimatAsli: string;
  kind: ItemKind;
  dueRaw?: string;
  aturan?: AturanBahasaId;
}): string {
  const { kalimatAsli, kind, dueRaw, aturan = ATURAN_ID } = params;
  let judul = kalimatAsli.replace(/\s+/g, ' ').trim();

  // 1. Buang @mention pembuka atau sapaan/filler pembuka ("btw,", "nih,", "juga buat", "lanjut 2 hal sekalian:", "aman <nama>", "tenang <nama>")
  judul = judul
    .replace(/^@[a-z0-9._-]+\s*,?\s*/i, '')
    .replace(/^(?:mantap|alhamdulillah|oke\s+siap)[^,.!?]{0,24}[,.]\s*(?:eh\s+tapi|tapi|nah|terus)?\s*/i, '')
    .replace(/^(?:aman|tenang)\s+[a-z]{2,15}(?:\s+(?:tidak|ga|gk|gak)\s+apa-?apa)?\s*[,.:!]\s*/i, '')
    .replace(/^(?:eh\s+)?(?:sorry|maaf)(?:\s+banget)?(?:\s+(?:guys|ges|ya|semua))?\s*[,.:!]\s*/i, '')
    .replace(/^(?:ya|lagi|juga|satu\s+catatan(?:\s+[a-z]+)?\s+juga|mau\s+nanya(?:\s+(?:sebentar|dikit))?)\s*[,.:]\s*/i, '')
    .replace(/^(?:nih|juga\s+buat|btw|oh\s+iya(?:\s+(?:guys|ges|temen-temen))?|ada\s+nih|terakhir\s+nih|eh\s+tapi|nah|jadi|terus)\s*[,.:]?\s*/i, '')
    .replace(/^(?:(?:lanjut|sekalian)\s+\d+\s+hal(?:\s+sekalian)?|\d+\s+hal(?:\s+sekalian)?)\s*[,.:]?\s*/i, '')
    .replace(/^@[a-z0-9._-]+\s+(?:tolong|mohon|minta)\s+/i, '');

  // 2. Buang penanda sopan santun / catatan eksplisit & konektor sisa di awal kalimat (berulang hingga bersih)
  const awalanUrut = [...aturan.penanda.awalan_sopan_santun].sort((a, b) => b.length - a.length);
  const rePrefiksNote =
    /^(?:catatan(?:\s+(?:penting|lagi|tambahan|kecil|desain|logistik))?|sekadar\s+info(?:\s+juga)?|info(?:\s+juga)?|ya|lagi|juga|terus|nah|btw)\s*[,.:!]\s*/i;
  let berubah = true;
  while (berubah) {
    berubah = false;
    const kecil = judul.toLowerCase();
    for (const awalan of awalanUrut) {
      if (kecil.startsWith(awalan)) {
        const sisa = judul.slice(awalan.length);
        if (sisa.length === 0 || /^[\s,:]+/.test(sisa) || awalan.endsWith(':')) {
          judul = sisa.replace(/^[\s,:]+/, '').trim();
          berubah = true;
          break;
        }
      }
    }
    if (!berubah) {
      const bersihNote = judul.replace(rePrefiksNote, '').trim();
      if (bersihNote !== judul && bersihNote.length >= 4) {
        judul = bersihNote;
        berubah = true;
      }
    }
  }

  // 3. Buang frasa tanggal/tenggat yang sudah terekstrak (hanya untuk tugas agar konteks kalimat tetap jelas bila pendek)
  if (dueRaw && dueRaw.trim().length > 0 && kind === 'task') {
    const escaped = dueRaw.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const reTanggalDenganPengantar = new RegExp(
      `\\b(?:(?:di|pada|sebelum|hari|tgl\\.?|tanggal|paling\\s+lambat|paling\\s+telat|selambatnya|selambat-lambatnya|maksimal|deadline|batas(?:\\s+waktu)?)\\s+)*${escaped}\\b`,
      'i',
    );
    const kandidatTanpaTanggal = judul
      .replace(reTanggalDenganPengantar, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (hitungKata(kandidatTanpaTanggal) >= 3) {
      judul = kandidatTanpaTanggal;
    }
  }

  // 4. Buang kata pengisi di akhir kalimat ("ya", "dong", "deh", dll.)
  const pengisiRegex = new RegExp(
    `(?:,\\s*|\\s+)(?:${aturan.penanda.pengisi_judul.join('|')})([.!?]*)$`,
    'i',
  );
  judul = judul.replace(pengisiRegex, '$1').trim();

  // 5. Rapikan tanda baca akhir (pertahankan '?' untuk pertanyaan)
  if (kind === 'question') {
    judul = judul.replace(/[.!,;]+$/g, '').trim();
    if (!judul.endsWith('?')) {
      judul = `${judul}?`;
    }
  } else {
    judul = judul.replace(/[.!?,;:]+$/g, '').trim();
    while (hitungKata(judul) > 3 && RE_KATA_GANTUNG_AKHIR.test(judul)) {
      judul = judul.replace(RE_KATA_GANTUNG_AKHIR, '').replace(/[.!?,;:]+$/g, '').trim();
    }
  }

  // 6. Fallback ke kalimat asli terpangkas jika terlalu pendek (< 3 kata)
  if (hitungKata(judul) < 3) {
    const fallback = kalimatAsli
      .replace(/[.!?,;:]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const dasarFallback =
      kind === 'question' && !fallback.endsWith('?') ? `${fallback}?` : fallback;
    return kapitalAwal(potongMaks80(dasarFallback));
  }

  return kapitalAwal(potongMaks80(judul));
}

const RE_FILLER_AWAL_MONOLOG =
  /^(?:(?:oke|ok|nah|jadi|terus|kemudian|lalu|nah\s+selanjutnya|selanjutnya|pertama|kedua|ketiga|terakhir|nah\s+ini|ini\s+dia|sekarang|makanya|so|intinya|pokoknya|nah\s+untuk|untuk|oh\s+iya|btw|ya)\b[\s,.:!-]*|(?:teman[\s-]+teman|temen[\s-]+temen|teman\s*[123]|temen\s*[123]|guys|ges)\b[\s,.:!-]*|(?:aku\s+(?:izin|coba\s+share|harap)[^,.]{0,40}[,.:]\s*)|(?:ada\s+pertanyaan[^:]{0,60}:\s*)|(?:bahwa\s+))/i;

function buangFillerAwalMonolog(teks: string): string {
  let hasil = teks;
  for (let iter = 0; iter < 10; iter += 1) {
    const bersih = hasil.replace(RE_FILLER_AWAL_MONOLOG, '');
    if (bersih === hasil) break;
    hasil = bersih;
  }
  return hasil;
}

const RE_FILLER_TENGAH_MONOLOG =
  /\b(?:teman[\s-]+teman|temen[\s-]+temen|teman\s*[123]|temen\s*[123]|gitu\s+ya|gitu\s+kan|gitu|ya\s+kan|dong|nih)\b/gi;

const RE_PENANDA_FOKUS_MONOLOG =
  /\b(?:tolong|silakan|silahkan|segera|pastikan|wajib|jangan\s+lupa|harus|mohon|batas\s+akhir|deadline|cut\s*off|paling\s+(?:lambat|cepat)|syarat|ketentuan|formatnya|ukuran\s+maksimal|tidak\s+termasuk|bersifat\s+opsional|diberikan\s+bagi|dikirimkan|didistribusikan|merupakan|artinya|hanya\s+memuat|belum\s+ter-?update|secara\s+berkala|melalui\s+email|periode\s+pengisian|sampai\s+(?:tanggal|tgl)|sebelum\s+(?:tanggal|tgl))\b/i;

/**
 * Mengekstrak klausa fokus paling informatif dari kalimat panjang hasil transkrip
 * lisan/webinar agar judul tidak dipotong dari kata filler pembuka paragraf.
 */
export function ekstrakKlausaFokus(teksKalimat: string): string {
  const bersih = teksKalimat.replace(/\s+/g, ' ').trim();
  if (bersih.length <= 95 && !RE_FILLER_AWAL_MONOLOG.test(bersih)) {
    return bersih;
  }

  const pecahan = bersih
    .split(/(?:[;!?]|\s*:\s*(?=[a-zA-Z])|\s+bahwa\s+|\s*,\s*(?=(?:tolong|silakan|silahkan|segera|pastikan|wajib|jangan\s+lupa|harus|mohon|batas|deadline|paling\s+|syarat|ketentuan|formatnya|ukuran\s+maksimal|tidak\s+termasuk|bersifat\s+|untuk\s+|sampai\s+))|\s+(?=(?:yang\s+mana|dimana|nah\s+|makanya\s+|so\s+)))/i)
    .map((p) => p.trim())
    .filter((p) => p.length >= 12);

  let pilihan = pecahan.find((p) => RE_PENANDA_FOKUS_MONOLOG.test(p)) ?? pecahan[0] ?? bersih;

  pilihan = buangFillerAwalMonolog(pilihan)
    .replace(/\b(?:boleh\s+di\s*next(?:\s+slide)?|next\s+slide)\b/gi, ' ')
    .replace(RE_FILLER_TENGAH_MONOLOG, ' ')
    .replace(/,\s*,+/g, ',')
    .replace(/\s+/g, ' ')
    .replace(/^[,.:;\s]+|[,.:;\s]+$/g, '')
    .trim();

  if (hitungKata(pilihan) < 4) {
    return buangFillerAwalMonolog(bersih)
      .replace(RE_FILLER_TENGAH_MONOLOG, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return pilihan;
}
