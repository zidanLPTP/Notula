import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { PercakapanEmas } from '../src/evaluasi/metrik.js';
import { MODEL_KLASIFIER_BAWAAN } from '../src/klasifier/muat-model.js';
import { extract } from '../src/lapis0/ekstrak.js';
import { parseSource } from '../src/pengurai/urai-sumber.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const akarRepo = path.resolve(direktoriIni, '../../..');

function main() {
  const folderDev = path.join(akarRepo, 'data/gold/dev');
  const daftar = fs
    .readdirSync(folderDev)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(folderDev, f), 'utf8')) as PercakapanEmas);

  // Gabungkan segmen terurai dari percakapan dev hingga tepat 1.000 segmen.
  const kumpulanSegmen: ReturnType<typeof parseSource>['segments'] = [];
  const potonganTeks: string[] = [];
  let putaran = 0;
  while (kumpulanSegmen.length < 1000) {
    const sumber = daftar[putaran % daftar.length]!;
    const hasil = parseSource({
      rawText: sumber.raw_text,
      type: sumber.source_type ?? 'text',
      occurredAt: sumber.occurred_at ?? '2026-12-14T09:00:00.000Z',
    });
    for (const seg of hasil.segments) {
      kumpulanSegmen.push({ ...seg, idx: kumpulanSegmen.length });
      potonganTeks.push(seg.text);
      if (kumpulanSegmen.length >= 1000) break;
    }
    putaran += 1;
  }

  const parsed: ReturnType<typeof parseSource> = {
    detectedFormat: 'chat_timestamp',
    hasSpeakers: true,
    segments: kumpulanSegmen,
    rawText: potonganTeks.join('\n'),
  };

  const durasiA: number[] = [];
  const durasiB: number[] = [];

  for (let i = 0; i < 5; i += 1) {
    const t0 = performance.now();
    extract(parsed, { people: [], occurredAt: '2026-12-14T09:00:00.000Z', mode: 'rules_only' });
    durasiA.push(performance.now() - t0);

    const t1 = performance.now();
    extract(parsed, {
      people: [],
      occurredAt: '2026-12-14T09:00:00.000Z',
      mode: 'hybrid',
      model: MODEL_KLASIFIER_BAWAAN,
    });
    durasiB.push(performance.now() - t1);
  }

  durasiA.sort((a, b) => a - b);
  durasiB.sort((a, b) => a - b);
  const mem = process.memoryUsage();

  console.info(
    JSON.stringify(
      {
        segmen: parsed.segments.length,
        rules_only_p50_ms: Number(durasiA[2]!.toFixed(2)),
        rules_only_max_ms: Number(durasiA[4]!.toFixed(2)),
        hybrid_p50_ms: Number(durasiB[2]!.toFixed(2)),
        hybrid_max_ms: Number(durasiB[4]!.toFixed(2)),
        rss_mb: Number((mem.rss / 1024 / 1024).toFixed(2)),
        heap_used_mb: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
      },
      null,
      2,
    ),
  );
}

main();
