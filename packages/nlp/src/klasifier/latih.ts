import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { ekstrakFiturJarang } from './fitur.js';
import { softmaxSuhu } from './inferensi.js';
import {
  DIMENSI_HASH,
  KELAS_KLASIFIER,
  type FiturJarangItem,
  type KelasKlasifier,
  type LabelSampelMasukan,
  type ModelKlasifier,
  type OpsiLatihKlasifier,
  type SampelLatih,
} from './tipe-klasifier.js';

function buatPrngMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function acakIndeksInPlace(arr: Int32Array, prng: () => number): void {
  for (let i = 0; i < arr.length; i += 1) {
    arr[i] = i;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(prng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
}

export interface SampelTerekstrak {
  fitur: FiturJarangItem[];
  label: LabelSampelMasukan;
}

export interface HasilBobotPadat {
  bobotPadat: Float64Array[];
  biasPadat: Float64Array;
  daftarIndeksAktif: number[];
  trainedSamples: number;
  filteredNoteSamples: number;
}

/**
 * Menjalankan SGD regresi logistik multinomial pada matriks bobot padat tanpa serialisasi sparse.
 * Dipakai langsung di inner CV untuk menghindari alokasi objek berulang.
 */
export function latihBobotPadat(
  sampelTerekstrak: SampelTerekstrak[],
  opts: OpsiLatihKlasifier = {},
): HasilBobotPadat {
  const l2 = opts.l2 ?? 5e-4;
  const epochs = opts.epochs ?? 30;
  const lrAwal = opts.learningRate ?? 0.55;
  const seed = opts.seed ?? 20_261_216;

  let jumlahNoteDisaring = 0;
  const dataValid: Array<{ fitur: FiturJarangItem[]; labelIdx: number }> = [];

  for (const s of sampelTerekstrak) {
    if (s.label === 'note') {
      jumlahNoteDisaring += 1;
      continue;
    }
    const idxKelas = KELAS_KLASIFIER.indexOf(s.label);
    if (idxKelas < 0) continue;
    dataValid.push({ fitur: s.fitur, labelIdx: idxKelas });
  }

  // Hitung bobot kelas seimbang (ringan, dibatasi [0.75, 2.0]) agar kelas minoritas seperti decision/done tidak tenggelam.
  const hitungKelas = new Float64Array(KELAS_KLASIFIER.length);
  for (const item of dataValid) {
    hitungKelas[item.labelIdx] = (hitungKelas[item.labelIdx] ?? 0) + 1;
  }
  const rataRataKelas = dataValid.length / Math.max(1, KELAS_KLASIFIER.length);
  const bobotKelas = Array.from(hitungKelas, (n) =>
    n > 0 ? Math.min(2.0, Math.max(0.75, Math.sqrt(rataRataKelas / n))) : 1.0,
  );

  // Matriks bobot padat sementara selama SGD (5 x 16.384 Float64 ≈ 640 KB).
  const bobotPadat = Array.from(
    { length: KELAS_KLASIFIER.length },
    () => new Float64Array(DIMENSI_HASH),
  );
  const biasPadat = new Float64Array(KELAS_KLASIFIER.length);
  const indeksAktif = new Set<number>();
  for (const item of dataValid) {
    for (const f of item.fitur) {
      indeksAktif.add(f.idx);
    }
  }
  const daftarIndeksAktif = Array.from(indeksAktif);

  const prng = buatPrngMulberry32(seed);
  const urutan = new Int32Array(dataValid.length);
  const logits = new Float64Array(KELAS_KLASIFIER.length);
  const probs = new Float64Array(KELAS_KLASIFIER.length);

  for (let epoch = 0; epoch < epochs; epoch += 1) {
    const lr = lrAwal / (1 + 0.08 * epoch);
    acakIndeksInPlace(urutan, prng);

    for (let u = 0; u < urutan.length; u += 1) {
      const contoh = dataValid[urutan[u]!]!;
      let maks = -Infinity;

      for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
        let sum = biasPadat[c]!;
        const wKelas = bobotPadat[c]!;
        for (const f of contoh.fitur) {
          sum += wKelas[f.idx]! * f.val;
        }
        logits[c] = sum;
        if (sum > maks) maks = sum;
      }

      let sumExp = 0;
      for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
        const e = Math.exp(logits[c]! - maks);
        probs[c] = e;
        sumExp += e;
      }
      for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
        probs[c] = probs[c]! / sumExp;
      }

      const pengaliKelas = bobotKelas[contoh.labelIdx] ?? 1.0;

      for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
        const target = c === contoh.labelIdx ? 1 : 0;
        const gradien = (probs[c]! - target) * pengaliKelas;
        biasPadat[c] = biasPadat[c]! - lr * gradien;

        const wKelas = bobotPadat[c]!;
        for (const f of contoh.fitur) {
          wKelas[f.idx] = wKelas[f.idx]! - lr * (gradien * f.val + l2 * wKelas[f.idx]!);
        }
      }
    }
  }

  return {
    bobotPadat,
    biasPadat,
    daftarIndeksAktif,
    trainedSamples: dataValid.length,
    filteredNoteSamples: jumlahNoteDisaring,
  };
}

/** Memprediksi kelas tertinggi langsung dari matriks bobot padat (tanpa konversi sparse). */
export function prediksiDariBobotPadat(
  bobotPadat: Float64Array[],
  biasPadat: Float64Array,
  fitur: FiturJarangItem[],
): KelasKlasifier {
  let idxTerbaik = 0;
  let skorTerbaik = -Infinity;
  for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
    let sum = biasPadat[c]!;
    const wKelas = bobotPadat[c]!;
    for (const f of fitur) {
      sum += wKelas[f.idx]! * f.val;
    }
    if (sum > skorTerbaik) {
      skorTerbaik = sum;
      idxTerbaik = c;
    }
  }
  return KELAS_KLASIFIER[idxTerbaik]!;
}

/**
 * Melatih regresi logistik multinomial 5 kelas (SGD + regularisasi L2) dari sampel fitur siap pakai.
 * Sampel bertipe `'note'` disaring sebelum pelatihan.
 */
export function trainClassifierDariFitur(
  sampelTerekstrak: SampelTerekstrak[],
  opts: OpsiLatihKlasifier = {},
): ModelKlasifier {
  const l2 = opts.l2 ?? 5e-4;
  const epochs = opts.epochs ?? 30;
  const temperature = opts.temperature ?? 1.0;

  const { bobotPadat, biasPadat, daftarIndeksAktif, trainedSamples, filteredNoteSamples } =
    latihBobotPadat(sampelTerekstrak, opts);

  const biases = {} as Record<KelasKlasifier, number>;
  const sparseWeights = {} as Record<KelasKlasifier, Record<string, number>>;

  for (let c = 0; c < KELAS_KLASIFIER.length; c += 1) {
    const namaKelas = KELAS_KLASIFIER[c]!;
    biases[namaKelas] = Number(biasPadat[c]!.toFixed(6));
    const peta: Record<string, number> = {};
    const wKelas = bobotPadat[c]!;
    for (const idx of daftarIndeksAktif) {
      const nilai = wKelas[idx]!;
      if (Math.abs(nilai) >= 2e-3) {
        peta[String(idx)] = Number(nilai.toFixed(5));
      }
    }
    sparseWeights[namaKelas] = peta;
  }

  return {
    version: '0.4.0',
    dimensi: DIMENSI_HASH,
    classes: KELAS_KLASIFIER,
    l2,
    temperature,
    weights: opts.weights ?? {
      w1: 0.48,
      w2: 0.4,
      w3: 0.12,
      penaltiRetoris: 0.25,
    },
    thresholds: opts.thresholds ?? {
      yakin: 0.75,
      ragu: 0.45,
    },
    biases,
    sparseWeights,
    meta: {
      trainedSamples,
      filteredNoteSamples,
      epochs,
    },
  };
}

/**
 * Melatih regresi logistik multinomial 5 kelas (SGD + regularisasi L2) pada hashing 2^14 dimensi.
 * Sampel bertipe `'note'` disaring sebelum pelatihan agar tidak mengacaukan distribusi model.
 */
export function trainClassifier(
  samples: SampelLatih[],
  opts: OpsiLatihKlasifier = {},
  aturan: AturanBahasaId = ATURAN_ID,
): ModelKlasifier {
  const terekstrak: SampelTerekstrak[] = samples.map((s) => ({
    fitur: s.label === 'note' ? [] : ekstrakFiturJarang(s.text, aturan),
    label: s.label,
  }));
  return trainClassifierDariFitur(terekstrak, opts);
}

/**
 * Menyetel suhu kalibrasi probabilitas (temperature scaling) pada fold validasi internal
 * tanpa mengubah argmax klasifikasi, meminimalkan Negative Log-Likelihood.
 */
export function kalibrasiSuhu(
  model: ModelKlasifier,
  sampelValidasi: SampelLatih[],
  aturan: AturanBahasaId = ATURAN_ID,
): number {
  const kandidat = [0.6, 0.8, 1.0, 1.2, 1.5, 1.8, 2.2];
  const valid = sampelValidasi.filter((s) => s.label !== 'note');
  if (valid.length === 0) return 1.0;

  const fiturCache = valid.map((s) => {
    const f = ekstrakFiturJarang(s.text, aturan);
    const logits = {} as Record<KelasKlasifier, number>;
    for (const cls of KELAS_KLASIFIER) {
      let sum = model.biases[cls] ?? 0;
      const w = model.sparseWeights[cls] ?? {};
      for (const item of f) {
        const valW = w[String(item.idx)];
        if (valW !== undefined) sum += valW * item.val;
      }
      logits[cls] = sum;
    }
    return { logits, label: s.label as KelasKlasifier };
  });

  let suhuTerbaik = 1.0;
  let nllTerbaik = Infinity;

  for (const suhu of kandidat) {
    let nll = 0;
    for (const row of fiturCache) {
      const probs = softmaxSuhu(row.logits, suhu);
      const pTarget = Math.max(1e-9, probs[row.label]);
      nll -= Math.log(pTarget);
    }
    if (nll < nllTerbaik) {
      nllTerbaik = nll;
      suhuTerbaik = suhu;
    }
  }

  return suhuTerbaik;
}
