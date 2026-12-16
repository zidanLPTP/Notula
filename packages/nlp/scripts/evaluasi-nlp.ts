import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  evaluasiPercakapan,
  type HasilEvaluasi,
  type PercakapanEmas,
} from '../src/evaluasi/metrik.js';
import type { ModelKlasifier } from '../src/klasifier/tipe-klasifier.js';
import { jalankanNestedCv } from '../src/klasifier/validasi-silang.js';
import { extract } from '../src/lapis0/ekstrak.js';
import { parseSource } from '../src/pengurai/urai-sumber.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const akarRepo = path.resolve(direktoriIni, '../../..');

function uraiArgumen(argv: string[]): { split: 'dev' | 'heldout'; config: 'A' | 'B' | 'ALL' } {
  let split: 'dev' | 'heldout' = 'dev';
  let config: 'A' | 'B' | 'ALL' = 'ALL';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--split' && argv[i + 1]) {
      const nilai = argv[i + 1];
      if (nilai === 'heldout' || nilai === 'dev') split = nilai;
      i += 1;
    } else if (arg?.startsWith('--split=')) {
      const nilai = arg.slice('--split='.length);
      if (nilai === 'heldout' || nilai === 'dev') split = nilai;
    } else if (arg === '--config' && argv[i + 1]) {
      const nilai = argv[i + 1]?.toUpperCase();
      if (nilai === 'A' || nilai === 'B') config = nilai;
      i += 1;
    } else if (arg?.startsWith('--config=')) {
      const nilai = arg.slice('--config='.length).toUpperCase();
      if (nilai === 'A' || nilai === 'B') config = nilai;
    }
  }
  return { split, config };
}

function muatFolderPercakapan(split: 'dev' | 'heldout'): PercakapanEmas[] {
  const dir = path.join(akarRepo, 'data/gold', split);
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as PercakapanEmas);
}

function cetakHasil(label: string, ev: HasilEvaluasi) {
  console.info(`\n=== Konfigurasi ${label} (N=${ev.jumlahPercakapan} percakapan, ${ev.jumlahKalimat} kalimat, ${ev.jumlahSegmen} segmen) ===`);
  console.info(
    `Macro-F1 (task/decision/question): ${ev.macroF1} | task F1=${ev.perJenis.task.f1} (P=${ev.perJenis.task.precision}, R=${ev.perJenis.task.recall}) | decision F1=${ev.perJenis.decision.f1} | question F1=${ev.perJenis.question.f1}`,
  );
  console.info(
    `Evaluasi note eksplisit terpisah: F1=${ev.noteTerpisah.f1} (TP=${ev.noteTerpisah.tp}, FP=${ev.noteTerpisah.fp}, FN=${ev.noteTerpisah.fn}) | Salah positif/100 segmen=${ev.salahPositifPer100Segmen}`,
  );
  console.info(
    `Atribut hasSpeakers=true  (N=${ev.atributBerpembicara.jumlahItemCocok}): Akurasi PJ=${ev.atributBerpembicara.akurasiPj}, Akurasi Tenggat=${ev.atributBerpembicara.akurasiTenggat} (benar=${ev.atributBerpembicara.tenggatBenar}, kosong=${ev.atributBerpembicara.tenggatBelumDiisi}, salah=${ev.atributBerpembicara.tenggatSalah}), PerluDicek=${ev.atributBerpembicara.rasioPerluDicek}`,
  );
  console.info(
    `Atribut hasSpeakers=false (N=${ev.atributTanpaPembicara.jumlahItemCocok}): Akurasi PJ=${ev.atributTanpaPembicara.akurasiPj}, TanpaPJ Tepat=${ev.atributTanpaPembicara.rasioTanpaPjTepat}, Akurasi Tenggat=${ev.atributTanpaPembicara.akurasiTenggat}, PerluDicek=${ev.atributTanpaPembicara.rasioPerluDicek}`,
  );
  console.info(`ECE=${ev.ece} | Latensi p50=${ev.latensiP50Ms} ms, p95=${ev.latensiP95Ms} ms`);
}

function main() {
  const { split, config } = uraiArgumen(process.argv.slice(2));
  const percakapan = muatFolderPercakapan(split);

  if (split === 'dev') {
    const cv = jalankanNestedCv(percakapan);
    if (config === 'A' || config === 'ALL') cetakHasil('A (Aturan saja — dev)', cv.konfigurasiA);
    if (config === 'B' || config === 'ALL') cetakHasil('B (Aturan + Klasifier nested CV — dev)', cv.konfigurasiB);

    console.info(`\n[nlp:eval] Ringkasan F1 per fold: ${cv.ringkasanFold.map((f) => `F${f.fold}: A=${f.f1KonfigurasiA} B=${f.f1KonfigurasiB}`).join(' | ')}`);

    if (config === 'ALL' && cv.konfigurasiB.macroF1 < cv.konfigurasiA.macroF1) {
      console.error('[nlp:eval] REGRESI: Konfigurasi B tidak mengalahkan Konfigurasi A pada Set Pengembangan.');
      process.exit(1);
    }
    return;
  }

  // Split heldout: muat model beku dari packages/nlp/model/classifier.json
  const berkasModel = path.join(akarRepo, 'packages/nlp/model/classifier.json');
  const modelBeku = JSON.parse(fs.readFileSync(berkasModel, 'utf8')) as ModelKlasifier;

  const jalankan = (mode: 'rules_only' | 'hybrid') =>
    evaluasiPercakapan(
      percakapan.map((p) => {
        const parsed = parseSource({
          rawText: p.raw_text,
          type: p.type,
          tz: p.tz,
          occurredAt: p.anchor,
          singleSpeakerOwner: p.single_speaker_owner,
        });
        return {
          gold: p,
          pred: extract(parsed, {
            people: p.people.map((nama, idx) => ({ id: `p-${idx + 1}`, displayName: nama })),
            ownerName: p.owner_name ?? 'Pemilik',
            tz: p.tz,
            occurredAt: p.anchor,
            mode,
            model: mode === 'hybrid' ? modelBeku : null,
          }),
        };
      }),
    );

  if (config === 'A' || config === 'ALL') cetakHasil('A (Aturan saja — heldout)', jalankan('rules_only'));
  if (config === 'B' || config === 'ALL') cetakHasil('B (Aturan + Klasifier beku — heldout)', jalankan('hybrid'));
}

main();
