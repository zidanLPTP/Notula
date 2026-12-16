import { cekKesiapanMesinNlp, extract, parseSource } from './index.js';

// Uji asap deterministik Lapis 0 aturan; evaluasi metrik klasifier penuh ditambahkan pada T4 & T8.
const ringkasan = cekKesiapanMesinNlp({
  anchor: new Date('2026-12-14T09:00:00+07:00'),
  tz: 'Asia/Jakarta',
});

const contohUrai = parseSource({
  rawText: [
    '14/12/26 09.00 - Dina: Tolong Budi kirim rekap RAB sebelum Jumat depan ya.',
    '14/12/26 09.02 - Budi: Siap!',
    '14/12/26 09.05 - Tari: Catatan: ruangan pindah ke Lab RPL.',
  ].join('\n'),
  type: 'text',
  tz: ringkasan.tz,
});

const hasil = extract(contohUrai, {
  people: [{ id: 'p-budi', displayName: 'Budi', aliases: ['mas budi'] }],
  tz: ringkasan.tz,
  anchorFallbackIso: ringkasan.anchorIso,
});

console.info(
  `[nlp:eval] Lapis 0 aturan (${ringkasan.versi}) OK: ${hasil.items.length} item dari ${hasil.stats.segments} segmen (${hasil.stats.ms} ms).`,
);
process.exit(0);
