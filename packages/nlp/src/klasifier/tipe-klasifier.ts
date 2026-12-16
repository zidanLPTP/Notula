export const KELAS_KLASIFIER = ['task', 'decision', 'question', 'done', 'other'] as const;
export type KelasKlasifier = (typeof KELAS_KLASIFIER)[number];

export const DIMENSI_HASH = 16_384; // 2^14 dimensi

export type LabelSampelMasukan = KelasKlasifier | 'note';

export interface SampelLatih {
  conversationId?: string;
  text: string;
  label: LabelSampelMasukan;
}

export interface BobotSkorGabungan {
  w1: number; // Bobot probabilitas klasifier
  w2: number; // Bobot penanda aturan
  w3: number; // Bonus tenggat / PJ
  penaltiRetoris: number;
}

export interface AmbangKeputusan {
  yakin: number; // default 0.75
  ragu: number; // default 0.45
}

export interface ModelKlasifier {
  version: string;
  dimensi: number;
  classes: readonly KelasKlasifier[];
  l2: number;
  temperature: number;
  weights: BobotSkorGabungan;
  thresholds: AmbangKeputusan;
  biases: Record<KelasKlasifier, number>;
  sparseWeights: Record<KelasKlasifier, Record<string, number>>;
  meta: {
    trainedSamples: number;
    filteredNoteSamples: number;
    epochs: number;
    nestedCvMacroF1?: number;
  };
}

export interface OpsiLatihKlasifier {
  l2?: number;
  epochs?: number;
  learningRate?: number;
  seed?: number;
  temperature?: number;
  weights?: BobotSkorGabungan;
  thresholds?: AmbangKeputusan;
}

export interface FiturJarangItem {
  idx: number;
  val: number;
}

export interface HasilKlasifikasi {
  label: KelasKlasifier;
  probabilities: Record<KelasKlasifier, number>;
  logits: Record<KelasKlasifier, number>;
  confidence: number;
}
