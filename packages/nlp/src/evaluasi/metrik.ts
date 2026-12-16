import type { ItemKind } from '@notula/shared';
import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import type { ExtractResult, ItemEkstraksi } from '../lapis0/tipe-ekstraksi.js';

export interface ItemEmas {
  kind: ItemKind;
  evidence_segments: number[];
  title: string;
  assignee: string | null;
  due: string | null;
  due_precision: 'date' | 'datetime' | 'event' | 'none';
}

export interface KalimatEmas {
  conversation_id: string;
  segment_idx: number;
  text: string;
  label: 'task' | 'decision' | 'question' | 'done' | 'other' | 'note';
  origin: string;
}

export interface PercakapanEmas {
  conversation_id: string;
  category: string;
  type: 'text' | 'audio';
  anchor: string;
  tz: string;
  has_speakers: boolean;
  single_speaker_owner: boolean;
  owner_name?: string;
  people: string[];
  raw_text: string;
  sentences: KalimatEmas[];
  items: ItemEmas[];
  status_updates: Array<{
    type: 'done' | 'postpone' | 'drop';
    target_title: string;
    evidence_segments: number[];
  }>;
}

const CACHE_STOPWORDS = new WeakMap<AturanBahasaId, Set<string>>();

function ambilStopwords(aturan: AturanBahasaId): Set<string> {
  let s = CACHE_STOPWORDS.get(aturan);
  if (!s) {
    s = new Set(aturan.stopwords);
    CACHE_STOPWORDS.set(aturan, s);
  }
  return s;
}

function tokenBersihJudul(teks: string, aturan: AturanBahasaId): string[] {
  const stopwords = ambilStopwords(aturan);
  const tokens = teks.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return tokens.filter((t) => !stopwords.has(t));
}

function jaccardToken(a: string[], b: string[]): number {
  if (a.length === 0 && b.length === 0) return 1;
  if (a.length === 0 || b.length === 0) return 0;
  const setA = new Set(a);
  const setB = new Set(b);
  let irisan = 0;
  for (const x of setA) {
    if (setB.has(x)) irisan += 1;
  }
  const gabungan = setA.size + setB.size - irisan;
  return gabungan > 0 ? irisan / gabungan : 0;
}

function trigramKarakter(teks: string): Map<string, number> {
  const bersih = `  ${teks}  `;
  const peta = new Map<string, number>();
  for (let i = 0; i <= bersih.length - 3; i += 1) {
    const tri = bersih.slice(i, i + 3);
    peta.set(tri, (peta.get(tri) ?? 0) + 1);
  }
  return peta;
}

function cosineTrigram(teksA: string, teksB: string): number {
  const mA = trigramKarakter(teksA);
  const mB = trigramKarakter(teksB);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, va] of mA) {
    normA += va * va;
    const vb = mB.get(k);
    if (vb) dot += va * vb;
  }
  for (const vb of mB.values()) {
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom > 0 ? dot / denom : 0;
}

/**
 * Menghitung kemiripan judul sesuai evaluation.md 4.1:
 * `0.5 * Jaccard_token(pred, gold) + 0.5 * Cosine_trigram_karakter(pred, gold)`
 * setelah normalisasi huruf kecil & pembuangan stopwords Bahasa Indonesia.
 */
export function kemiripanJudul(
  pred: string,
  gold: string,
  aturan: AturanBahasaId = ATURAN_ID,
): number {
  const tokA = tokenBersihJudul(pred, aturan);
  const tokB = tokenBersihJudul(gold, aturan);
  const jac = jaccardToken(tokA, tokB);
  const strA = tokA.join(' ');
  const strB = tokB.join(' ');
  const cos = cosineTrigram(strA || pred.toLowerCase(), strB || gold.toLowerCase());
  return Number((0.5 * jac + 0.5 * cos).toFixed(4));
}

export interface MetrikKelas {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface MetrikAtributSubset {
  jumlahItemCocok: number;
  akurasiPj: number;
  rasioTanpaPjTepat: number;
  tenggatBenar: number;
  tenggatBelumDiisi: number;
  tenggatSalah: number;
  akurasiTenggat: number;
  rasioPerluDicek: number;
}

export interface BucketKalibrasi {
  rentang: string;
  jumlah: number;
  rataKeyakinan: number;
  akurasiNyata: number;
}

export interface HasilEvaluasi {
  jumlahPercakapan: number;
  jumlahSegmen: number;
  jumlahKalimat: number;
  perJenis: Record<'task' | 'decision' | 'question', MetrikKelas>;
  macroF1: number;
  noteTerpisah: MetrikKelas;
  salahPositifPer100Segmen: number;
  atributBerpembicara: MetrikAtributSubset;
  atributTanpaPembicara: MetrikAtributSubset;
  kalibrasi: BucketKalibrasi[];
  ece: number;
  latensiP50Ms: number;
  latensiP95Ms: number;
}

function hitungPrf(tp: number, fp: number, fn: number): MetrikKelas {
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    tp,
    fp,
    fn,
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
  };
}

function ambilTanggalYmd(isoOrDate: string | null | undefined): string | null {
  if (!isoOrDate) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const tgl = new Date(isoOrDate);
  if (Number.isNaN(tgl.getTime())) return null;
  // Konversi ke WIB (+7 jam) untuk perbandingan tanggal acuan Indonesia
  const wib = new Date(tgl.getTime() + 7 * 3600_000);
  const y = wib.getUTCFullYear();
  const m = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const d = String(wib.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface MasukanEvaluasiPercakapan {
  gold: PercakapanEmas;
  pred: ExtractResult;
}

export function evaluasiPercakapan(
  pasangan: MasukanEvaluasiPercakapan[],
  aturan: AturanBahasaId = ATURAN_ID,
): HasilEvaluasi {
  const hitungJenis: Record<
    'task' | 'decision' | 'question' | 'note',
    { tp: number; fp: number; fn: number }
  > = {
    task: { tp: 0, fp: 0, fn: 0 },
    decision: { tp: 0, fp: 0, fn: 0 },
    question: { tp: 0, fp: 0, fn: 0 },
    note: { tp: 0, fp: 0, fn: 0 },
  };

  let totalSegmen = 0;
  let totalKalimat = 0;
  const latensiMs: number[] = [];

  const subsetStats = (hasSpeakers: boolean) => ({
    hasSpeakers,
    cocok: 0,
    pjBenar: 0,
    tanpaPjHarus: 0,
    tanpaPjTepat: 0,
    tenggatHarus: 0,
    tenggatBenar: 0,
    tenggatKosong: 0,
    tenggatSalah: 0,
    perluDicek: 0,
  });
  const statSpk = subsetStats(true);
  const statNoSpk = subsetStats(false);

  const kalibrasiPoin: Array<{ conf: number; benar: boolean }> = [];

  for (const { gold, pred } of pasangan) {
    totalSegmen += pred.stats.segments;
    totalKalimat += gold.sentences.length;
    latensiMs.push(pred.stats.ms);

    const predDipakai = new Set<number>();
    const goldTerpenuhi = new Set<number>();

    // Cocokkan 1-ke-1 antara item emas dan prediksi berdasarkan bukti beririsan, jenis sama, dan kemiripan judul >= 0.60
    for (let gIdx = 0; gIdx < gold.items.length; gIdx += 1) {
      const gItem = gold.items[gIdx]!;
      let terbaikPIdx = -1;
      let skorTerbaik = 0;

      for (let pIdx = 0; pIdx < pred.items.length; pIdx += 1) {
        if (predDipakai.has(pIdx)) continue;
        const pItem = pred.items[pIdx]!;
        if (pItem.kind !== gItem.kind) continue;

        const adaIrisanBukti = pItem.evidence.some((ev) =>
          gItem.evidence_segments.includes(ev.segmentIdx),
        );
        if (!adaIrisanBukti) continue;

        const sim = kemiripanJudul(pItem.title, gItem.title, aturan);
        if (sim >= 0.6 && sim > skorTerbaik) {
          skorTerbaik = sim;
          terbaikPIdx = pIdx;
        }
      }

      if (terbaikPIdx >= 0) {
        predDipakai.add(terbaikPIdx);
        goldTerpenuhi.add(gIdx);
        hitungJenis[gItem.kind].tp += 1;

        const pMatched: ItemEkstraksi = pred.items[terbaikPIdx]!;
        kalibrasiPoin.push({ conf: pMatched.confidence, benar: true });

        const bucket = gold.has_speakers ? statSpk : statNoSpk;
        bucket.cocok += 1;
        if (pMatched.needsCheck) bucket.perluDicek += 1;

        if (gItem.kind === 'task') {
          if (gItem.assignee === null) {
            bucket.tanpaPjHarus += 1;
            if (!pMatched.assignee) {
              bucket.tanpaPjTepat += 1;
              bucket.pjBenar += 1;
            }
          } else if (
            pMatched.assignee &&
            pMatched.assignee.name.toLowerCase() === gItem.assignee.toLowerCase()
          ) {
            bucket.pjBenar += 1;
          }
        } else {
          bucket.pjBenar += 1;
        }

        if (gItem.due_precision === 'date' || gItem.due_precision === 'datetime') {
          bucket.tenggatHarus += 1;
          const predYmd = ambilTanggalYmd(pMatched.due?.resolved ? pMatched.due.iso : null);
          if (!predYmd) {
            bucket.tenggatKosong += 1;
          } else if (predYmd === gItem.due) {
            bucket.tenggatBenar += 1;
          } else {
            bucket.tenggatSalah += 1;
          }
        }
      } else {
        hitungJenis[gItem.kind].fn += 1;
      }
    }

    for (let pIdx = 0; pIdx < pred.items.length; pIdx += 1) {
      if (!predDipakai.has(pIdx)) {
        const pItem = pred.items[pIdx]!;
        hitungJenis[pItem.kind].fp += 1;
        kalibrasiPoin.push({ conf: pItem.confidence, benar: false });
      }
    }
  }

  const mTask = hitungPrf(hitungJenis.task.tp, hitungJenis.task.fp, hitungJenis.task.fn);
  const mDec = hitungPrf(hitungJenis.decision.tp, hitungJenis.decision.fp, hitungJenis.decision.fn);
  const mQue = hitungPrf(hitungJenis.question.tp, hitungJenis.question.fp, hitungJenis.question.fn);
  const mNote = hitungPrf(hitungJenis.note.tp, hitungJenis.note.fp, hitungJenis.note.fn);
  const macroF1 = Number(((mTask.f1 + mDec.f1 + mQue.f1) / 3).toFixed(4));

  const totalFpTigaJenis = hitungJenis.task.fp + hitungJenis.decision.fp + hitungJenis.question.fp;
  const salahPositifPer100Segmen =
    totalSegmen > 0 ? Number(((totalFpTigaJenis / totalSegmen) * 100).toFixed(2)) : 0;

  const ringkasAtribut = (b: ReturnType<typeof subsetStats>): MetrikAtributSubset => ({
    jumlahItemCocok: b.cocok,
    akurasiPj: b.cocok > 0 ? Number((b.pjBenar / b.cocok).toFixed(4)) : 0,
    rasioTanpaPjTepat:
      b.tanpaPjHarus > 0 ? Number((b.tanpaPjTepat / b.tanpaPjHarus).toFixed(4)) : 1,
    tenggatBenar: b.tenggatBenar,
    tenggatBelumDiisi: b.tenggatKosong,
    tenggatSalah: b.tenggatSalah,
    akurasiTenggat: b.tenggatHarus > 0 ? Number((b.tenggatBenar / b.tenggatHarus).toFixed(4)) : 0,
    rasioPerluDicek: b.cocok > 0 ? Number((b.perluDicek / b.cocok).toFixed(4)) : 0,
  });

  const rentangBucket = [
    { label: '0.00–0.45', min: 0, max: 0.45 },
    { label: '0.45–0.75', min: 0.45, max: 0.75 },
    { label: '0.75–1.00', min: 0.75, max: 1.01 },
  ];
  let ece = 0;
  const kalibrasi: BucketKalibrasi[] = rentangBucket.map((rb) => {
    const isi = kalibrasiPoin.filter((p) => p.conf >= rb.min && p.conf < rb.max);
    const n = isi.length;
    if (n === 0) {
      return { rentang: rb.label, jumlah: 0, rataKeyakinan: 0, akurasiNyata: 0 };
    }
    const rataConf = isi.reduce((s, x) => s + x.conf, 0) / n;
    const akurasi = isi.filter((x) => x.benar).length / n;
    ece += (n / Math.max(1, kalibrasiPoin.length)) * Math.abs(rataConf - akurasi);
    return {
      rentang: rb.label,
      jumlah: n,
      rataKeyakinan: Number(rataConf.toFixed(4)),
      akurasiNyata: Number(akurasi.toFixed(4)),
    };
  });

  const urutMs = [...latensiMs].sort((a, b) => a - b);
  const ambilPersentil = (p: number) =>
    urutMs.length === 0 ? 0 : urutMs[Math.min(urutMs.length - 1, Math.floor(urutMs.length * p))]!;

  return {
    jumlahPercakapan: pasangan.length,
    jumlahSegmen: totalSegmen,
    jumlahKalimat: totalKalimat,
    perJenis: { task: mTask, decision: mDec, question: mQue },
    macroF1,
    noteTerpisah: mNote,
    salahPositifPer100Segmen,
    atributBerpembicara: ringkasAtribut(statSpk),
    atributTanpaPembicara: ringkasAtribut(statNoSpk),
    kalibrasi,
    ece: Number(ece.toFixed(4)),
    latensiP50Ms: Number(ambilPersentil(0.5).toFixed(2)),
    latensiP95Ms: Number(ambilPersentil(0.95).toFixed(2)),
  };
}
