import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  DIMENSI_HASH,
  KELAS_KLASIFIER,
  MODEL_KLASIFIER_BAWAAN,
  classify,
  ekstrakFiturJarang,
  extract,
  jalankanNestedCv,
  kemiripanJudul,
  parseSource,
  trainClassifier,
  type PercakapanEmas,
  type SampelLatih,
} from '../index.js';

const direktoriIni = path.dirname(fileURLToPath(import.meta.url));
const folderDev = path.resolve(direktoriIni, '../../../../data/gold/dev');
const berkasModel = path.resolve(direktoriIni, '../../model/classifier.json');

function muatDevPercakapan(): PercakapanEmas[] {
  return fs
    .readdirSync(folderDev)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(fs.readFileSync(path.join(folderDev, f), 'utf8')) as PercakapanEmas);
}

describe('Klasifier 5 kelas, fitur 2^14, nested CV, & integrasi Lapis 0', () => {
  it('mengekstrak vektor fitur jarang berdimensi 2^14 (16.384) yang ternormalisasi L2', () => {
    const fitur = ekstrakFiturJarang('Tolong Budi kirim laporan proyek sebelum Jumat.');
    expect(DIMENSI_HASH).toBe(16_384);
    expect(fitur.length).toBeGreaterThan(10);
    for (const item of fitur) {
      expect(item.idx).toBeGreaterThanOrEqual(0);
      expect(item.idx).toBeLessThan(DIMENSI_HASH);
    }
    const normKuadrat = fitur.reduce((acc, item) => acc + item.val * item.val, 0);
    expect(normKuadrat).toBeCloseTo(1, 3);
  });

  it('menyaring sampel note sebelum pelatihan dan melakukan inferensi 5 kelas secara deterministik', () => {
    const sampel: SampelLatih[] = [
      { text: 'Tolong kirim berkas ke dosen besok', label: 'task' },
      { text: 'Budi cek ulang daftar hadir rapat', label: 'task' },
      { text: 'Fix kita pakai format PDF saja', label: 'decision' },
      { text: 'Disepakati presentasi hari Jumat jam sepuluh', label: 'decision' },
      { text: 'Kapan pengumpulan tugas akhir dilakukan?', label: 'question' },
      { text: 'Apakah berkas sudah lengkap semua?', label: 'question' },
      { text: 'Slide presentasi sudah selesai dikirim tadi', label: 'done' },
      { text: 'Laporan bab dua sudah beres semua', label: 'done' },
      { text: 'Selamat pagi teman-teman selamat beristirahat', label: 'other' },
      { text: 'Makasih banyak infonya ya kak', label: 'other' },
      { text: 'Catatan: ruangan dipindah ke lantai dua', label: 'note' },
    ];

    const model = trainClassifier(sampel, { l2: 5e-4, epochs: 25 });
    expect(model.classes).toEqual(KELAS_KLASIFIER);
    expect(model.meta.trainedSamples).toBe(10);
    expect(model.meta.filteredNoteSamples).toBe(1);

    const hasil = classify(model, 'Tolong cek ulang lampiran besok');
    expect(KELAS_KLASIFIER).toContain(hasil.label);
    const totalProb = Object.values(hasil.probabilities).reduce((a, b) => a + b, 0);
    expect(totalProb).toBeCloseTo(1, 3);
  });

  it('memuat artefak model classifier.json di bawah 100 ms', () => {
    const mulai = performance.now();
    const mentah = fs.readFileSync(berkasModel, 'utf8');
    const dimuat = JSON.parse(mentah) as typeof MODEL_KLASIFIER_BAWAAN;
    const durasiMs = performance.now() - mulai;

    expect(durasiMs).toBeLessThan(100);
    expect(dimuat.dimensi).toBe(16_384);
    expect(dimuat.classes).toEqual(KELAS_KLASIFIER);
    expect(MODEL_KLASIFIER_BAWAAN.version).toBe(dimuat.version);
  });

  it('mengintegrasikan skor gabungan di extract() (menyaring other & menandai tier=classifier)', () => {
    const parsed = parseSource({
      rawText: [
        '14/12/26 09.00 - Dina: Pagi semua, jangan lupa minum air putih ya hari ini panas banget.',
        '14/12/26 09.02 - Tari: Bagian diagram alur biar aku rapikan sore nanti sepulang praktikum.',
        '14/12/26 09.04 - Budi: Catatan: tautan berkas ada di deskripsi grup.',
      ].join('\n'),
      type: 'text',
    });

    const hasilA = extract(parsed, { people: [], mode: 'rules_only' });
    const hasilB = extract(parsed, {
      people: [],
      mode: 'hybrid',
      model: MODEL_KLASIFIER_BAWAAN,
    });

    // Kalimat basa-basi non-aksi ("jangan lupa minum air putih") lolos di A sebagai FP, namun tersaring di B
    expect(hasilA.items.some((i) => i.title.toLowerCase().includes('minum air putih'))).toBe(true);
    expect(hasilB.items.some((i) => i.title.toLowerCase().includes('minum air putih'))).toBe(false);

    // Tugas nyata tetap ditemukan dengan kontribusi klasifier; note tetap rules eksplisit
    const tugasB = hasilB.items.find((i) => i.kind === 'task');
    expect(tugasB).toBeDefined();
    expect(tugasB?.tier).toBe('classifier');

    const noteB = hasilB.items.find((i) => i.kind === 'note');
    expect(noteB?.tier).toBe('rules');
  });

  it('menghitung kemiripanJudul sesuai rumus evaluation.md 4.1 setelah membuang stopwords', () => {
    expect(
      kemiripanJudul('Kirim laporan ke dosen', 'Kirim laporan ke dosen pembimbing'),
    ).toBeGreaterThanOrEqual(0.6);
    expect(kemiripanJudul('Cetak spanduk acara', 'Bayar sewa genset')).toBeLessThan(0.6);
  });

  // Menjalankan nested CV penuh (5 fold luar x 3 fold dalam) secara deterministik: ~3,5 detik bila sendirian,
  // tetapi bisa 3-4x lebih lambat saat Vitest menjalankan suite api/web secara paralel. Batas khusus 30 detik
  // tetap menjamin uji berakhir sendiri tanpa melonggarkan batas global 10 detik.
  it(
    'grouped 5-fold nested CV pada Set Pengembangan (dev) membuat Konfigurasi B mengalahkan garis dasar A',
    { timeout: 30_000 },
    () => {
      const devConvs = muatDevPercakapan();
      expect(devConvs).toHaveLength(24);

      const hasilCv = jalankanNestedCv(devConvs);
      expect(hasilCv.konfigurasiA.jumlahKalimat).toBeGreaterThanOrEqual(500);
      expect(hasilCv.ringkasanFold).toHaveLength(5);
      expect(hasilCv.konfigurasiB.macroF1).toBeGreaterThan(hasilCv.konfigurasiA.macroF1);
      expect(hasilCv.konfigurasiB.salahPositifPer100Segmen).toBeLessThan(
        hasilCv.konfigurasiA.salahPositifPer100Segmen,
      );
    },
  );
});
