import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import type { ItemEkstraksi } from './tipe-ekstraksi.js';

const STOPWORDS_DEDUP_TAMBAHAN = new Set([
  'teman',
  'temen',
  'teman2',
  'temen2',
  'teman1',
  'teman3',
  'guys',
  'ges',
  'kak',
  'mas',
  'mba',
  'mbak',
  'pak',
  'ibu',
  'gitu',
  'banget',
  'aja',
  'saja',
  'udah',
  'sudah',
  'buat',
  'untuk',
  'dengan',
  'yang',
  'dari',
  'pada',
  'atau',
  'dan',
  'ini',
  'itu',
  'jadi',
  'juga',
  'lagi',
  'bisa',
  'akan',
  'kalau',
  'karena',
  'supaya',
  'agar',
  'bila',
  'saat',
  'tolong',
  'silakan',
  'silahkan',
  'segera',
  'pastikan',
  'wajib',
  'mohon',
  'jangan',
  'lupa',
  'nanti',
  'masih',
  'harus',
  'perlu',
  'tidak',
  'belum',
  'ada',
  'bisa',
  'bantu',
  'cek',
  'nih',
  'yaa',
  'dong',
  'deh',
  'kan',
  'yah',
  'oke',
  'nah',
]);

export function tokenKunciDedup(teks: string, stopwords?: Set<string>): string[] {
  const bersih = teks.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const hasil: string[] = [];
  for (const tok of bersih.split(/\s+/)) {
    if (tok.length < 3) continue;
    if (stopwords?.has(tok)) continue;
    if (STOPWORDS_DEDUP_TAMBAHAN.has(tok)) continue;
    if (/^\d{4}$/.test(tok)) continue;
    hasil.push(tok);
  }
  return hasil;
}

export function hitungJaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let irisan = 0;
  for (const tok of a) {
    if (b.has(tok)) irisan += 1;
  }
  const gabungan = a.size + b.size - irisan;
  return gabungan === 0 ? 0 : irisan / gabungan;
}

function hitungIrisan(a: Set<string>, b: Set<string>): number {
  let irisan = 0;
  for (const tok of a) {
    if (b.has(tok)) irisan += 1;
  }
  return irisan;
}

export function hitungTfIdfCosine(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, va] of a) {
    normA += va * va;
    const vb = b.get(k);
    if (vb !== undefined) dot += va * vb;
  }
  for (const vb of b.values()) {
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function ambilYmd(iso: string | undefined): string | null {
  if (!iso) return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(iso);
  return m ? m[1]! : null;
}

function selisihHariYmd(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const ta = Date.parse(`${a}T00:00:00Z`);
  const tb = Date.parse(`${b}T00:00:00Z`);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return null;
  return Math.abs(Math.round((ta - tb) / 86_400_000));
}

function skorKualitasItem(item: ItemEkstraksi): number {
  let skor = item.confidence * 10;
  if (!item.needsCheck) skor += 4;
  if (item.due?.resolved) skor += 2;
  if (item.description && item.description.length >= 20) skor += 1;
  if (item.title.length >= 22 && item.title.length <= 76) skor += 1.5;
  if (item.kind === 'task' || item.kind === 'decision') skor += 0.5;
  return skor;
}

function gabungBukti(
  utama: ItemEkstraksi['evidence'],
  tambahan: ItemEkstraksi['evidence'],
): ItemEkstraksi['evidence'] {
  const kunciAda = new Set(utama.map((b) => `${b.segmentIdx}:${b.start}:${b.end}`));
  const hasil = [...utama];
  for (const b of tambahan) {
    const kunci = `${b.segmentIdx}:${b.start}:${b.end}`;
    if (!kunciAda.has(kunci)) {
      kunciAda.add(kunci);
      hasil.push(b);
    }
  }
  return hasil;
}

/**
 * Menggabungkan item ekstraksi duplikat lintas segmen menggunakan kemiripan
 * TF-IDF cosine, Jaccard token utama, dan kedekatan tanggal tenggat.
 * Dapat digunakan ulang pada pasca-pemrosesan jalur LLM.
 */
export function deduplikasiItemLintasSegmen(
  items: ItemEkstraksi[],
  opsi?: {
    ambangJaccard?: number;
    ambangCosine?: number;
    aturan?: AturanBahasaId;
    aktifPaksa?: boolean;
  },
): ItemEkstraksi[] {
  const ambangMin = opsi?.aktifPaksa ? 2 : 15;
  if (items.length < ambangMin) return items;

  const stopwords = new Set((opsi?.aturan ?? ATURAN_ID).stopwords);
  const ambangJaccard = opsi?.ambangJaccard ?? 0.44;
  const ambangCosine = opsi?.ambangCosine ?? 0.54;

  const daftarToken = items.map((it) => tokenKunciDedup(it.title, stopwords));
  const df = new Map<string, number>();
  for (const tokens of daftarToken) {
    const unik = new Set(tokens);
    for (const tok of unik) {
      df.set(tok, (df.get(tok) ?? 0) + 1);
    }
  }

  const nDok = items.length;
  const vektorTfIdf: Array<Map<string, number>> = daftarToken.map((tokens) => {
    const tf = new Map<string, number>();
    for (const tok of tokens) {
      tf.set(tok, (tf.get(tok) ?? 0) + 1);
    }
    const vec = new Map<string, number>();
    for (const [tok, count] of tf) {
      const idf = Math.log((nDok + 1) / ((df.get(tok) ?? 0) + 1)) + 1;
      vec.set(tok, count * idf);
    }
    return vec;
  });

  const setToken = daftarToken.map((tokens) => new Set(tokens));
  const hasil: Array<{ item: ItemEkstraksi; tokens: Set<string>; vec: Map<string, number> }> = [];

  for (let i = 0; i < items.length; i += 1) {
    const kandidat = items[i]!;
    const tokK = setToken[i]!;
    const vecK = vektorTfIdf[i]!;
    const ymdK = ambilYmd(kandidat.due?.iso);

    let cocokIdx = -1;
    for (let j = 0; j < hasil.length; j += 1) {
      const ada = hasil[j]!;
      const samaJenis = ada.item.kind === kandidat.kind;
      const pasanganKompatibel =
        samaJenis ||
        (ada.item.kind === 'task' && kandidat.kind === 'note') ||
        (ada.item.kind === 'note' && kandidat.kind === 'task') ||
        (ada.item.kind === 'decision' && kandidat.kind === 'note') ||
        (ada.item.kind === 'note' && kandidat.kind === 'decision');
      if (!pasanganKompatibel) continue;

      const jac = hitungJaccard(tokK, ada.tokens);
      const cos = hitungTfIdfCosine(vecK, ada.vec);
      const irisan = hitungIrisan(tokK, ada.tokens);
      const ymdA = ambilYmd(ada.item.due?.iso);
      const selisihTgl = selisihHariYmd(ymdK, ymdA);
      const tanggalSamaAtauDekat = selisihTgl !== null && selisihTgl <= 1;

      const duplikatTanggalSama =
        tanggalSamaAtauDekat &&
        (jac >= 0.3 ||
          cos >= 0.38 ||
          (irisan >= 2 && Math.min(tokK.size, ada.tokens.size) <= 6));
      const duplikatTeksTinggi =
        samaJenis && (jac >= ambangJaccard || cos >= ambangCosine);

      if (duplikatTanggalSama || duplikatTeksTinggi) {
        cocokIdx = j;
        break;
      }
    }

    if (cocokIdx === -1) {
      hasil.push({ item: kandidat, tokens: tokK, vec: vecK });
      continue;
    }

    const simpan = hasil[cocokIdx]!;
    const buktiGabung = gabungBukti(simpan.item.evidence, kandidat.evidence);
    const triggersGabung = Array.from(new Set([...simpan.item.triggers, ...kandidat.triggers]));

    if (skorKualitasItem(kandidat) > skorKualitasItem(simpan.item)) {
      const ambilDueLama = !kandidat.due?.resolved && simpan.item.due?.resolved;
      hasil[cocokIdx] = {
        item: {
          ...kandidat,
          evidence: buktiGabung,
          triggers: triggersGabung,
          ...(ambilDueLama ? { due: simpan.item.due } : {}),
          ...(ambilDueLama && simpan.item.needsCheck ? { needsCheck: true } : {}),
        },
        tokens: tokK,
        vec: vecK,
      };
    } else {
      const ambilDueBaru = !simpan.item.due?.resolved && kandidat.due?.resolved;
      simpan.item = {
        ...simpan.item,
        evidence: buktiGabung,
        triggers: triggersGabung,
        ...(ambilDueBaru ? { due: kandidat.due } : {}),
        ...(ambilDueBaru && kandidat.needsCheck ? { needsCheck: true } : {}),
        ...(!simpan.item.description && kandidat.description
          ? { description: kandidat.description }
          : {}),
      };
    }
  }

  return hasil.map((h) => h.item);
}

/**
 * Validasi kewajaran tahun tanggal terhadap tanggal acuan rapat.
 * Berguna untuk menyaring halusinasi tahun pada jalur LLM maupun typo ASR pada NLP lokal.
 */
export function validasiTanggalWajar(
  iso: string | undefined,
  anchorIso: string,
): { valid: boolean; perluDicek: boolean; alasan?: string } {
  if (!iso) return { valid: false, perluDicek: false };
  const tahunTgl = Number(iso.slice(0, 4));
  const tahunAcuan = Number(anchorIso.slice(0, 4));
  if (Number.isNaN(tahunTgl) || Number.isNaN(tahunAcuan)) {
    return { valid: false, perluDicek: true, alasan: 'Format tanggal tidak valid' };
  }
  if (tahunAcuan - tahunTgl > 2) {
    return { valid: true, perluDicek: true, alasan: 'Tahun tertinggal lebih dari 2 tahun dari acuan' };
  }
  if (tahunTgl - tahunAcuan > 2) {
    return { valid: true, perluDicek: true, alasan: 'Tahun lebih dari 2 tahun di masa depan' };
  }
  return { valid: true, perluDicek: false };
}
