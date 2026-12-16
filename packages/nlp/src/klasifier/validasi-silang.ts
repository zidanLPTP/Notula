import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import {
  evaluasiPercakapan,
  type HasilEvaluasi,
  type MasukanEvaluasiPercakapan,
  type PercakapanEmas,
} from '../evaluasi/metrik.js';
import { extract } from '../lapis0/ekstrak.js';
import { parseSource } from '../pengurai/urai-sumber.js';
import type { HasilUraiSumber } from '../pengurai/tipe-pengurai.js';
import { ekstrakFiturJarang } from './fitur.js';
import { classify } from './inferensi.js';
import {
  kalibrasiSuhu,
  latihBobotPadat,
  prediksiDariBobotPadat,
  trainClassifier,
  trainClassifierDariFitur,
  type SampelTerekstrak,
} from './latih.js';
import type { AmbangKeputusan, BobotSkorGabungan } from './tipe-klasifier.js';

export interface RingkasanFoldCv {
  fold: number;
  jumlahPercakapanUji: number;
  l2Terpilih: number;
  suhuTerpilih: number;
  bobotTerpilih: BobotSkorGabungan;
  ambangTerpilih: AmbangKeputusan;
  f1KonfigurasiA: number;
  f1KonfigurasiB: number;
}

export interface HasilNestedCv {
  konfigurasiA: HasilEvaluasi;
  konfigurasiB: HasilEvaluasi;
  ringkasanFold: RingkasanFoldCv[];
  l2GlobalDisarankan: number;
  suhuGlobalDisarankan: number;
  bobotDisarankan: BobotSkorGabungan;
  ambangDisarankan: AmbangKeputusan;
  f1KlasifierManualOuf: number;
}

function ekstrakPadaPercakapan(
  perc: PercakapanEmas,
  parsedCache: Map<string, HasilUraiSumber>,
  opsi: { mode: 'rules_only' | 'hybrid'; model?: ReturnType<typeof trainClassifier> | null },
  aturan: AturanBahasaId,
) {
  let parsed = parsedCache.get(perc.conversation_id);
  if (!parsed) {
    parsed = parseSource({
      rawText: perc.raw_text,
      type: perc.type,
      tz: perc.tz,
      occurredAt: perc.anchor,
      singleSpeakerOwner: perc.single_speaker_owner,
    });
    parsedCache.set(perc.conversation_id, parsed);
  }

  const people = perc.people.map((nama, idx) => ({
    id: `p-${idx + 1}`,
    displayName: nama,
    aliases: [],
  }));

  return extract(parsed, {
    people,
    ownerName: perc.owner_name ?? 'Pemilik',
    tz: perc.tz,
    occurredAt: perc.anchor,
    aturan,
    mode: opsi.mode,
    model: opsi.model ?? null,
  });
}

function bagiKelompokFold(
  daftarPercakapan: PercakapanEmas[],
  jumlahFold: number,
): PercakapanEmas[][] {
  // Urutkan deterministik berdasarkan kategori & conversation_id lalu sebar round-robin (stratified per kelompok)
  const terurut = [...daftarPercakapan].sort((a, b) => {
    const cmpKat = a.category.localeCompare(b.category);
    return cmpKat !== 0 ? cmpKat : a.conversation_id.localeCompare(b.conversation_id);
  });

  const folds: PercakapanEmas[][] = Array.from({ length: jumlahFold }, () => []);
  for (let i = 0; i < terurut.length; i += 1) {
    folds[i % jumlahFold]!.push(terurut[i]!);
  }
  return folds;
}

function kumpulkanSampelTerekstrak(
  percakapanList: PercakapanEmas[],
  cacheFitur: Map<string, SampelTerekstrak[]>,
): SampelTerekstrak[] {
  const hasil: SampelTerekstrak[] = [];
  for (const p of percakapanList) {
    const daftar = cacheFitur.get(p.conversation_id) ?? [];
    for (const s of daftar) hasil.push(s);
  }
  return hasil;
}

function hitungMacroF1KlasifikasiKalimat(prediksi: Array<{ gold: string; pred: string }>): number {
  const kelasUji = ['task', 'decision', 'question', 'done'] as const;
  let totalF1 = 0;
  for (const cls of kelasUji) {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    for (const row of prediksi) {
      if (row.pred === cls && row.gold === cls) tp += 1;
      else if (row.pred === cls && row.gold !== cls) fp += 1;
      else if (row.pred !== cls && row.gold === cls) fn += 1;
    }
    const prec = tp + fp > 0 ? tp / (tp + fp) : 0;
    const rec = tp + fn > 0 ? tp / (tp + fn) : 0;
    totalF1 += prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
  }
  return totalF1 / kelasUji.length;
}

function setelHiperparameterInnerCv(
  trainConvs: PercakapanEmas[],
  cacheFitur: Map<string, SampelTerekstrak[]>,
  parsedCache: Map<string, HasilUraiSumber>,
  aturan: AturanBahasaId,
): {
  l2: number;
  suhu: number;
  bobot: BobotSkorGabungan;
  ambang: AmbangKeputusan;
} {
  const innerFolds = bagiKelompokFold(trainConvs, 3);
  const gridL2 = [1e-4, 5e-4, 2e-3];
  // Sampel latih/validasi inner disiapkan sekali per fold, dipakai ulang untuk setiap kandidat L2.
  const sampelInner = innerFolds.map((_, f) => ({
    latih: kumpulkanSampelTerekstrak(innerFolds.filter((__, idx) => idx !== f).flat(), cacheFitur),
    validasi: kumpulkanSampelTerekstrak(innerFolds[f]!, cacheFitur).filter(
      (s) => s.label !== 'note',
    ),
  }));

  let l2Terbaik = 5e-4;
  let skorL2Terbaik = -1;

  for (const kandidatL2 of gridL2) {
    const semuaOuf: Array<{ gold: string; pred: string }> = [];
    for (const { latih, validasi } of sampelInner) {
      const padatInner = latihBobotPadat(latih, { l2: kandidatL2, epochs: 8 });
      for (const s of validasi) {
        semuaOuf.push({
          gold: s.label,
          pred: prediksiDariBobotPadat(padatInner.bobotPadat, padatInner.biasPadat, s.fitur),
        });
      }
    }
    const f1 = hitungMacroF1KlasifikasiKalimat(semuaOuf);
    if (f1 > skorL2Terbaik) {
      skorL2Terbaik = f1;
      l2Terbaik = kandidatL2;
    }
  }

  // Pilih suhu kalibrasi dan kombinasi bobot/ambang terbaik hanya menggunakan inner validation split dari trainConvs
  const valSlice = innerFolds[0]!;
  const trainSlice = innerFolds.slice(1).flat();
  const modelSuhu = trainClassifierDariFitur(kumpulkanSampelTerekstrak(trainSlice, cacheFitur), {
    l2: l2Terbaik,
    epochs: 16,
  });
  const sampelSuhu = valSlice.flatMap((p) =>
    p.sentences.map((s) => ({ text: s.text, label: s.label })),
  );
  const suhuTerbaik = kalibrasiSuhu(modelSuhu, sampelSuhu, aturan);
  modelSuhu.temperature = suhuTerbaik;

  const kandidatBobot: BobotSkorGabungan[] = [
    { w1: 0.48, w2: 0.4, w3: 0.12, penaltiRetoris: 0.25 },
    { w1: 0.55, w2: 0.35, w3: 0.1, penaltiRetoris: 0.25 },
  ];
  const kandidatAmbang: AmbangKeputusan[] = [
    { yakin: 0.75, ragu: 0.42 },
    { yakin: 0.75, ragu: 0.45 },
  ];

  let bobotTerbaik = kandidatBobot[0]!;
  let ambangTerbaik = kandidatAmbang[1]!;
  let macroItemTerbaik = -1;

  for (const b of kandidatBobot) {
    for (const a of kandidatAmbang) {
      modelSuhu.weights = b;
      modelSuhu.thresholds = a;
      const pasangan = valSlice.map((p) => ({
        gold: p,
        pred: ekstrakPadaPercakapan(p, parsedCache, { mode: 'hybrid', model: modelSuhu }, aturan),
      }));
      const evalInner = evaluasiPercakapan(pasangan, aturan);
      if (evalInner.macroF1 > macroItemTerbaik) {
        macroItemTerbaik = evalInner.macroF1;
        bobotTerbaik = b;
        ambangTerbaik = a;
      }
    }
  }

  return {
    l2: l2Terbaik,
    suhu: suhuTerbaik,
    bobot: bobotTerbaik,
    ambang: ambangTerbaik,
  };
}

/**
 * Menjalankan grouped 5-fold nested cross-validation pada Set Pengembangan (`dev`),
 * menyetel L2, suhu kalibrasi, bobot, dan ambang hanya di dalam fold latih,
 * lalu membandingkan secara adil Konfigurasi A (aturan saja) vs Konfigurasi B (aturan + klasifier terlatih manual).
 */
export function jalankanNestedCv(
  daftarPercakapanDev: PercakapanEmas[],
  aturan: AturanBahasaId = ATURAN_ID,
): HasilNestedCv {
  const cacheFitur = new Map<string, SampelTerekstrak[]>();
  const parsedCache = new Map<string, HasilUraiSumber>();
  for (const p of daftarPercakapanDev) {
    cacheFitur.set(
      p.conversation_id,
      p.sentences.map((s) => ({
        fitur: s.label === 'note' ? [] : ekstrakFiturJarang(s.text, aturan),
        label: s.label,
      })),
    );
  }

  const outerFolds = bagiKelompokFold(daftarPercakapanDev, 5);
  const pasanganA: MasukanEvaluasiPercakapan[] = [];
  const pasanganB: MasukanEvaluasiPercakapan[] = [];
  const ringkasanFold: RingkasanFoldCv[] = [];
  const oufKlasifikasi: Array<{ gold: string; pred: string }> = [];

  for (let k = 0; k < outerFolds.length; k += 1) {
    const testConvs = outerFolds[k]!;
    const trainConvs = outerFolds.filter((_, idx) => idx !== k).flat();

    const hiper = setelHiperparameterInnerCv(trainConvs, cacheFitur, parsedCache, aturan);
    const sampelTrain = kumpulkanSampelTerekstrak(trainConvs, cacheFitur);
    const modelFold = trainClassifierDariFitur(sampelTrain, {
      l2: hiper.l2,
      temperature: hiper.suhu,
      weights: hiper.bobot,
      thresholds: hiper.ambang,
      epochs: 22,
    });

    const foldA: MasukanEvaluasiPercakapan[] = [];
    const foldB: MasukanEvaluasiPercakapan[] = [];

    for (const perc of testConvs) {
      for (const s of perc.sentences) {
        if (s.label !== 'note') {
          oufKlasifikasi.push({
            gold: s.label,
            pred: classify(modelFold, s.text, aturan).label,
          });
        }
      }
      const predA = ekstrakPadaPercakapan(perc, parsedCache, { mode: 'rules_only' }, aturan);
      const predB = ekstrakPadaPercakapan(
        perc,
        parsedCache,
        { mode: 'hybrid', model: modelFold },
        aturan,
      );
      foldA.push({ gold: perc, pred: predA });
      foldB.push({ gold: perc, pred: predB });
      pasanganA.push({ gold: perc, pred: predA });
      pasanganB.push({ gold: perc, pred: predB });
    }

    const evalFoldA = evaluasiPercakapan(foldA, aturan);
    const evalFoldB = evaluasiPercakapan(foldB, aturan);

    ringkasanFold.push({
      fold: k + 1,
      jumlahPercakapanUji: testConvs.length,
      l2Terpilih: hiper.l2,
      suhuTerpilih: hiper.suhu,
      bobotTerpilih: hiper.bobot,
      ambangTerpilih: hiper.ambang,
      f1KonfigurasiA: evalFoldA.macroF1,
      f1KonfigurasiB: evalFoldB.macroF1,
    });
  }

  const l2Terurut = ringkasanFold.map((r) => r.l2Terpilih).sort((a, b) => a - b);
  const suhuTerurut = ringkasanFold.map((r) => r.suhuTerpilih).sort((a, b) => a - b);
  const foldTengah = ringkasanFold[Math.floor(ringkasanFold.length / 2)]!;

  return {
    konfigurasiA: evaluasiPercakapan(pasanganA, aturan),
    konfigurasiB: evaluasiPercakapan(pasanganB, aturan),
    ringkasanFold,
    l2GlobalDisarankan: l2Terurut[Math.floor(l2Terurut.length / 2)] ?? foldTengah.l2Terpilih,
    suhuGlobalDisarankan:
      suhuTerurut[Math.floor(suhuTerurut.length / 2)] ?? foldTengah.suhuTerpilih,
    bobotDisarankan: foldTengah.bobotTerpilih,
    ambangDisarankan: foldTengah.ambangTerpilih,
    f1KlasifierManualOuf: Number(hitungMacroF1KlasifikasiKalimat(oufKlasifikasi).toFixed(4)),
  };
}
