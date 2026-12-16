import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hitungWer } from '../src/evaluasi/wer.js';
import { kemiripanJudul, type ItemEmas } from '../src/evaluasi/metrik.js';
import { MODEL_KLASIFIER_BAWAAN } from '../src/klasifier/muat-model.js';
import { extract } from '../src/lapis0/ekstrak.js';
import { parseSource } from '../src/pengurai/urai-sumber.js';

interface SampelAudioWer {
  id: string;
  judul: string;
  anchor: string;
  has_speakers: boolean;
  single_speaker_owner: boolean;
  owner_name?: string;
  people: Array<{ id: string; display_name: string; aliases: string[] }>;
  referensi_verbatim: string;
  transkrip_mentah_stt: string;
  transkrip_sunting_manusia: string;
  items: ItemEmas[];
}

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const akarRepo = path.resolve(direktoriIni, '../../..');

function evaluasiSet(sampel: SampelAudioWer[], pakaiSuntingan: boolean) {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  let pjBenar = 0;
  let tenggatBenar = 0;
  let totalCocok = 0;
  let jumlahWer = 0;

  for (const s of sampel) {
    const teks = pakaiSuntingan ? s.transkrip_sunting_manusia : s.transkrip_mentah_stt;
    const wer = hitungWer(s.referensi_verbatim, teks);
    jumlahWer += wer.wer;

    const parsed = parseSource({
      rawText: teks,
      type: 'audio',
      occurredAt: s.anchor,
    });
    const hasil = extract(parsed, {
      people: s.people.map((p) => ({
        id: p.id,
        displayName: p.display_name,
        aliases: p.aliases,
      })),
      occurredAt: s.anchor,
      singleSpeakerOwner: s.single_speaker_owner,
      ownerName: s.owner_name,
      mode: 'hybrid',
      model: MODEL_KLASIFIER_BAWAAN,
    });

    const terpakai = new Set<number>();
    const emasList = s.items.filter((i) => i.kind !== 'note');
    for (const emas of emasList) {
      let idxCocok = -1;
      for (let i = 0; i < hasil.items.length; i += 1) {
        if (terpakai.has(i)) continue;
        const pred = hasil.items[i]!;
        if (pred.kind === emas.kind && kemiripanJudul(pred.title, emas.title) >= 0.6) {
          idxCocok = i;
          break;
        }
      }
      if (idxCocok >= 0) {
        terpakai.add(idxCocok);
        tp += 1;
        totalCocok += 1;
        const pred = hasil.items[idxCocok]!;
        if ((pred.assigneeName ?? null) === (emas.assignee ?? null)) pjBenar += 1;
        const tglPred = pred.dueAt ? pred.dueAt.slice(0, 10) : null;
        const tglEmas = emas.due ? emas.due.slice(0, 10) : null;
        if (tglPred === tglEmas) tenggatBenar += 1;
      } else {
        fn += 1;
      }
    }
    for (let i = 0; i < hasil.items.length; i += 1) {
      if (!terpakai.has(i) && hasil.items[i]!.kind !== 'note') {
        fp += 1;
      }
    }
  }

  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    rataWer: Number((jumlahWer / sampel.length).toFixed(4)),
    f1: Number(f1.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    akurasiPj: totalCocok > 0 ? Number((pjBenar / totalCocok).toFixed(4)) : 0,
    akurasiTenggat: totalCocok > 0 ? Number((tenggatBenar / totalCocok).toFixed(4)) : 0,
    tp,
    fp,
    fn,
    totalCocok,
  };
}

function main() {
  const jalurData = path.join(akarRepo, 'data/gold/audio-wer.json');
  const sampel = JSON.parse(fs.readFileSync(jalurData, 'utf8')) as SampelAudioWer[];
  const sebelum = evaluasiSet(sampel, false);
  const sesudah = evaluasiSet(sampel, true);
  console.info(JSON.stringify({ jumlahSampel: sampel.length, sebelum, sesudah }, null, 2));
}

main();
