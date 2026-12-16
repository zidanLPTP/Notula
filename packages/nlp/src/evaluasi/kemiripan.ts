import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';

export const AMBANG_USULAN_GABUNG = 0.72;
export const AMBANG_PRIORITAS_GABUNG = 0.9;

export interface ItemKemiripanMasukan {
  title: string;
  assigneePersonId?: string | null;
  assigneeName?: string | null;
  dueAt?: string | null;
}

function hitungTfIdfCosine(vektorA: string[], vektorB: string[]): number {
  if (vektorA.length === 0 || vektorB.length === 0) return 0;

  const tfA = new Map<string, number>();
  const tfB = new Map<string, number>();
  for (const t of vektorA) tfA.set(t, (tfA.get(t) ?? 0) + 1);
  for (const t of vektorB) tfB.set(t, (tfB.get(t) ?? 0) + 1);

  const semuaTerm = new Set([...tfA.keys(), ...tfB.keys()]);
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (const term of semuaTerm) {
    const adaDiA = tfA.has(term) ? 1 : 0;
    const adaDiB = tfB.has(term) ? 1 : 0;
    const df = adaDiA + adaDiB;
    // Korpus 2 dokumen + smoothing log((2 + 1) / (df + 1)) + 1 agar kata bersama tetap berbobot halus
    const idf = Math.log(3 / (df + 1)) + 1;
    const wA = (tfA.get(term) ?? 0) * idf;
    const wB = (tfB.get(term) ?? 0) * idf;
    dot += wA * wB;
    normA += wA * wA;
    normB += wB * wB;
  }

  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function tokenKataBersih(teks: string, stopwords: Set<string>): string[] {
  const kata = teks
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((k) => k.length > 0 && !stopwords.has(k));
  return kata;
}

function trigramKarakter(teks: string): string[] {
  const bersih = teks.toLowerCase().replace(/\s+/g, ' ').trim();
  if (bersih.length < 3) return bersih ? [bersih] : [];
  const hasil: string[] = [];
  for (let i = 0; i <= bersih.length - 3; i += 1) {
    hasil.push(bersih.slice(i, i + 3));
  }
  return hasil;
}

function pjSamaAtauKosong(a: ItemKemiripanMasukan, b: ItemKemiripanMasukan): number {
  const idA = a.assigneePersonId?.trim() || null;
  const idB = b.assigneePersonId?.trim() || null;
  const namaA = a.assigneeName?.trim().toLowerCase() || null;
  const namaB = b.assigneeName?.trim().toLowerCase() || null;

  if ((!idA && !namaA) || (!idB && !namaB)) return 1;
  if (idA && idB) return idA === idB ? 1 : 0;
  if (namaA && namaB) return namaA === namaB ? 1 : 0;
  return 0;
}

function tenggatDekatAtauKosong(a: ItemKemiripanMasukan, b: ItemKemiripanMasukan): number {
  if (!a.dueAt || !b.dueAt) return 1;
  const msA = Date.parse(a.dueAt);
  const msB = Date.parse(b.dueAt);
  if (Number.isNaN(msA) || Number.isNaN(msB)) return 1;
  const selisihHari = Math.abs(msA - msB) / (24 * 60 * 60 * 1000);
  return selisihHari <= 3 ? 1 : 0;
}

/**
 * Menghitung skor kemiripan lintas sumber [0..1] sesuai nlp-pipeline.md 13:
 * 0.6 * cos_tfidf_kata (bebas stopwords ID) + 0.2 * cos_tfidf_karakter (trigram)
 * + 0.1 * [PJ sama atau salah satu kosong] + 0.1 * [tenggat <= 3 hari atau salah satu kosong].
 */
export function similarity(
  a: ItemKemiripanMasukan,
  b: ItemKemiripanMasukan,
  aturan: AturanBahasaId = ATURAN_ID,
): number {
  const stopwords = new Set(aturan.stopwords.map((s) => s.toLowerCase()));
  const kataA = tokenKataBersih(a.title, stopwords);
  const kataB = tokenKataBersih(b.title, stopwords);
  const cosKata = hitungTfIdfCosine(kataA, kataB);

  const triA = trigramKarakter(a.title);
  const triB = trigramKarakter(b.title);
  const cosKarakter = hitungTfIdfCosine(triA, triB);

  const skorPj = pjSamaAtauKosong(a, b);
  const skorTenggat = tenggatDekatAtauKosong(a, b);

  const total = 0.6 * cosKata + 0.2 * cosKarakter + 0.1 * skorPj + 0.1 * skorTenggat;
  return Number(Math.min(1, Math.max(0, total)).toFixed(4));
}
