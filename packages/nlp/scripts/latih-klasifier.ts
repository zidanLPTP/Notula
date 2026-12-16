import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PercakapanEmas } from '../src/evaluasi/metrik.js';
import { trainClassifier } from '../src/klasifier/latih.js';
import type { SampelLatih } from '../src/klasifier/tipe-klasifier.js';
import { jalankanNestedCv } from '../src/klasifier/validasi-silang.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const akarRepo = path.resolve(direktoriIni, '../../..');
const folderDev = path.join(akarRepo, 'data/gold/dev');
const berkasJsonl = path.join(akarRepo, 'data/training/dev-sentences.jsonl');
const berkasModel = path.join(akarRepo, 'packages/nlp/model/classifier.json');

function muatPercakapanDev(): PercakapanEmas[] {
  const berkas = fs
    .readdirSync(folderDev)
    .filter((nama) => nama.endsWith('.json'))
    .sort();
  return berkas.map((nama) => {
    const isi = fs.readFileSync(path.join(folderDev, nama), 'utf8');
    return JSON.parse(isi) as PercakapanEmas;
  });
}

function muatSampelJsonl(): SampelLatih[] {
  const baris = fs
    .readFileSync(berkasJsonl, 'utf8')
    .split('\n')
    .map((b) => b.trim())
    .filter(Boolean);

  return baris.map((b) => {
    const obj = JSON.parse(b) as {
      conversation_id?: string;
      text: string;
      label: SampelLatih['label'];
    };
    return {
      conversationId: obj.conversation_id,
      text: obj.text,
      label: obj.label,
    };
  });
}

function main() {
  const mulai = performance.now();
  const devConvs = muatPercakapanDev();
  const sampelJsonl = muatSampelJsonl();

  console.info(
    `[nlp:train] Memuat ${devConvs.length} percakapan Set Pengembangan (${sampelJsonl.length} kalimat). Set Uji Beku tidak disentuh.`,
  );

  const hasilCv = jalankanNestedCv(devConvs);

  console.info(
    `[nlp:train] Grouped 5-fold nested CV -> Macro-F1 Konfigurasi A: ${hasilCv.konfigurasiA.macroF1} | Konfigurasi B: ${hasilCv.konfigurasiB.macroF1} (F1 kalimat manual OOF: ${hasilCv.f1KlasifierManualOuf})`,
  );

  const modelFinal = trainClassifier(sampelJsonl, {
    l2: hasilCv.l2GlobalDisarankan,
    temperature: hasilCv.suhuGlobalDisarankan,
    weights: hasilCv.bobotDisarankan,
    thresholds: hasilCv.ambangDisarankan,
    epochs: 32,
  });

  modelFinal.meta.nestedCvMacroF1 = hasilCv.konfigurasiB.macroF1;

  fs.mkdirSync(path.dirname(berkasModel), { recursive: true });
  fs.writeFileSync(berkasModel, JSON.stringify(modelFinal), 'utf8');

  const ukuranKb = (fs.statSync(berkasModel).size / 1024).toFixed(1);
  const durasiMs = (performance.now() - mulai).toFixed(1);
  console.info(
    `[nlp:train] Model tersimpan ke packages/nlp/model/classifier.json (${ukuranKb} KB, ${modelFinal.meta.trainedSamples} sampel latih, ${modelFinal.meta.filteredNoteSamples} sampel note disaring) dalam ${durasiMs} ms.`,
  );
}

main();
