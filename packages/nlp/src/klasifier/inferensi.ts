import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { ekstrakFiturJarang } from './fitur.js';
import {
  KELAS_KLASIFIER,
  type FiturJarangItem,
  type HasilKlasifikasi,
  type KelasKlasifier,
  type ModelKlasifier,
} from './tipe-klasifier.js';

export function softmaxSuhu(
  logits: Record<KelasKlasifier, number>,
  temperature: number,
): Record<KelasKlasifier, number> {
  const suhuAman = Math.max(0.1, temperature);
  let maksLogit = -Infinity;
  for (const cls of KELAS_KLASIFIER) {
    const v = logits[cls] / suhuAman;
    if (v > maksLogit) maksLogit = v;
  }

  let jumlahExp = 0;
  const expNilai = {} as Record<KelasKlasifier, number>;
  for (const cls of KELAS_KLASIFIER) {
    const e = Math.exp(logits[cls] / suhuAman - maksLogit);
    expNilai[cls] = e;
    jumlahExp += e;
  }

  const probs = {} as Record<KelasKlasifier, number>;
  for (const cls of KELAS_KLASIFIER) {
    probs[cls] = jumlahExp > 0 ? expNilai[cls] / jumlahExp : 1 / KELAS_KLASIFIER.length;
  }
  return probs;
}

export function prediksiDariFitur(
  model: ModelKlasifier,
  fitur: FiturJarangItem[],
): HasilKlasifikasi {
  const logits = {} as Record<KelasKlasifier, number>;

  for (const cls of KELAS_KLASIFIER) {
    let jumlah = model.biases[cls] ?? 0;
    const petaBobot = model.sparseWeights[cls] ?? {};
    for (const f of fitur) {
      const w = petaBobot[String(f.idx)];
      if (w !== undefined) {
        jumlah += w * f.val;
      }
    }
    logits[cls] = jumlah;
  }

  const probabilities = softmaxSuhu(logits, model.temperature);
  let labelTerbaik: KelasKlasifier = 'other';
  let probTerbaik = -1;
  for (const cls of KELAS_KLASIFIER) {
    if (probabilities[cls] > probTerbaik) {
      probTerbaik = probabilities[cls];
      labelTerbaik = cls;
    }
  }

  return {
    label: labelTerbaik,
    probabilities,
    logits,
    confidence: Number(probTerbaik.toFixed(4)),
  };
}

/**
 * Mengklasifikasikan satu kalimat teks menjadi salah satu dari 5 kelas
 * (`task|decision|question|done|other`) menggunakan perkalian titik jarang cepat.
 */
export function classify(
  model: ModelKlasifier,
  text: string,
  aturan: AturanBahasaId = ATURAN_ID,
): HasilKlasifikasi {
  const fitur = ekstrakFiturJarang(text, aturan);
  return prediksiDariFitur(model, fitur);
}
