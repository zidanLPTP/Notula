import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { normalize } from '../lapis0/normalisasi.js';
import { DIMENSI_HASH, type FiturJarangItem } from './tipe-klasifier.js';

function hashFnv1a(teks: string): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < teks.length; i += 1) {
    hash ^= teks.charCodeAt(i);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0) & (DIMENSI_HASH - 1);
}

interface CachePenandaFitur {
  namaUmumSet: Set<string>;
}

const CACHE_FITUR = new WeakMap<AturanBahasaId, CachePenandaFitur>();

function ambilCacheFitur(aturan: AturanBahasaId): CachePenandaFitur {
  let c = CACHE_FITUR.get(aturan);
  if (!c) {
    c = { namaUmumSet: new Set(aturan.nama_umum) };
    CACHE_FITUR.set(aturan, c);
  }
  return c;
}

function adaFrasaDalamTeks(teksNorm: string, kataSet: Set<string>, daftar: string[]): boolean {
  for (const item of daftar) {
    const bersih = item.trim().toLowerCase();
    if (!bersih) continue;
    if (!bersih.includes(' ') && !bersih.includes('-') && !bersih.endsWith(':')) {
      if (kataSet.has(bersih)) return true;
      continue;
    }
    if (teksNorm.includes(bersih)) return true;
  }
  return false;
}

/**
 * Mengekstrak vektor fitur jarang berdimensi 2^14 (16.384):
 * - n-gram karakter 2..5 pada teks ternormalisasi (dibatasi <= 256 karakter agar linear)
 * - fitur biner penanda kategori dari rules/id.json
 * - kuantisai panjang kalimat serta keberadaan tanggal/waktu dan nama/mention
 * lalu menormalisasinya dengan L2 norm.
 */
export function ekstrakFiturJarang(
  teksAsli: string,
  aturan: AturanBahasaId = ATURAN_ID,
): FiturJarangItem[] {
  const norm = normalize(teksAsli, aturan);
  const teks = `^${norm.ternormalisasi.slice(0, 256)}$`;
  const akumulator = new Map<number, number>();

  const tambah = (kunci: string, bobot: number) => {
    const idx = hashFnv1a(kunci);
    akumulator.set(idx, (akumulator.get(idx) ?? 0) + bobot);
  };

  // 1. N-gram karakter 2..5 (frekuensi log-scaled agar kata berulang tidak mendominasi)
  for (let n = 2; n <= 5; n += 1) {
    if (teks.length < n) continue;
    for (let i = 0; i <= teks.length - n; i += 1) {
      tambah(`g${n}:${teks.slice(i, i + n)}`, 1);
    }
  }

  // 2. Token kata unigram ternormalisasi (penguat langsung kata kunci penting)
  const daftarKata = norm.ternormalisasi.match(/[a-z0-9_]+/g) ?? [];
  const kataSet = new Set(daftarKata);
  for (const kata of daftarKata) {
    tambah(`w:${kata}`, 1.25);
  }

  // 3. Fitur biner penanda dari rules/id.json
  const tambahBiner = (nama: string, aktif: boolean, bobot: number = 1.8) => {
    if (aktif) tambah(`__fitur:${nama}`, bobot);
  };

  tambahBiner('direktif', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.direktif));
  tambahBiner(
    'kata_kerja',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.kata_kerja_perintah),
  );
  tambahBiner('komitmen', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.komitmen));
  tambahBiner(
    'kewajiban',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.kewajiban),
  );
  tambahBiner('relawan', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.relawan));
  tambahBiner('tenggat', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.tenggat));
  tambahBiner(
    'keputusan',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.keputusan),
    2.2,
  );
  tambahBiner(
    'pertanyaan',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.pertanyaan),
    2.0,
  );
  tambahBiner(
    'selesai',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.selesai),
    2.2,
  );
  tambahBiner('diundur', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.diundur));
  tambahBiner('batal', adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.penanda.batal));
  tambahBiner(
    'domain',
    adaFrasaDalamTeks(norm.ternormalisasi, kataSet, aturan.istilah_domain),
    1.4,
  );
  tambahBiner('tanda_tanya', teksAsli.includes('?'), 2.4);
  tambahBiner('emoji_konfirmasi', norm.konfirmasiEmojiTerdeteksi, 1.5);
  tambahBiner('orang_pertama', norm.orangPertamaTerdeteksi, 1.6);
  tambahBiner(
    'ralat_revisi',
    /\b(?:ralat|koreksi\s+(?:jumlah|jadwal|tanggal|data|target|angka)|revisi\s+(?:jadwal|keputusan|target|jumlah)|digeser\s+(?:ke|jadi)|dipindah\s+(?:ke|jadi)|ganti\s+jadi|ubah\s+jadi|bukan\s+[^,.!?]{1,25}\s+tapi|kita\s+kunci|kita\s+putuskan|wajib\s+pakai)\b/i.test(
      norm.ternormalisasi,
    ),
    2.2,
  );
  tambahBiner(
    'pengambilalihan',
    /\b(?:biar\s+(?:aku|saya|gw|gue)|(?:aku|saya|gw|gue)\s+(?:yang|yg)\s+(?:pegang|urus|kerjakan|kerjain|ambil|gantiin|rekam|bikin|buat))\b/i.test(
      norm.ternormalisasi,
    ),
    2.0,
  );
  tambahBiner(
    'candaan_imbauan',
    /\b(?:giveaway|ngimpi|wkwk|haha|jangan\s+pernah|selalu\s+(?:simpan|backup|cadangkan))\b/i.test(
      norm.ternormalisasi,
    ),
    1.8,
  );

  // 4. Panjang kalimat terkuantisasi
  const jumlahKata = daftarKata.length;
  const bucket =
    jumlahKata <= 3
      ? 'pendek'
      : jumlahKata <= 8
        ? 'sedang'
        : jumlahKata <= 18
          ? 'panjang'
          : 'sangat_panjang';
  tambahBiner(`len_${bucket}`, true, 1.2);

  // 5. Keberadaan tanggal/waktu dan nama/mention
  const adaAngkaWaktu =
    /\b\d{1,2}(?:[.:/-]\d{1,2})?\b/.test(norm.ternormalisasi) ||
    /\b(besok|lusa|minggu|senin|selasa|rabu|kamis|jumat|sabtu|pagi|siang|sore|malam|bulan)\b/.test(
      norm.ternormalisasi,
    );
  tambahBiner('ada_tanggal_waktu', adaAngkaWaktu, 1.3);

  const cacheFitur = ambilCacheFitur(aturan);
  const adaNama =
    /@[a-z0-9._-]+/.test(norm.ternormalisasi) ||
    /\b(?:pak|bu|mas|mba|mbak|kak|bang)\s+[a-z]{2,15}\b/.test(norm.ternormalisasi) ||
    daftarKata.some((k) => cacheFitur.namaUmumSet.has(k));
  tambahBiner('ada_nama_mention', adaNama, 1.3);

  // Normalisasi L2
  let jumlahKuadrat = 0;
  for (const val of akumulator.values()) {
    jumlahKuadrat += val * val;
  }
  const skala = jumlahKuadrat > 0 ? 1 / Math.sqrt(jumlahKuadrat) : 1;

  const hasil: FiturJarangItem[] = [];
  for (const [idx, val] of akumulator.entries()) {
    hasil.push({ idx, val: val * skala });
  }
  hasil.sort((a, b) => a.idx - b.idx);
  return hasil;
}
