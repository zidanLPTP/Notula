import { cekKesiapanMesinNlp } from './index.js';

// Skrip placeholder hingga aturan Lapis 0, dataset pengembangan, dan Set Uji Beku dibangun.
const ringkasan = cekKesiapanMesinNlp({
  anchor: new Date('2026-12-14T09:00:00+07:00'),
  tz: 'Asia/Jakarta',
});

console.info(
  `[nlp:eval] Placeholder aktif (${ringkasan.versi}). Evaluasi penuh akan dijalankan pada tahap Lapis 0 & klasifier.`,
);
process.exit(0);
