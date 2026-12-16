import { describe, expect, it } from 'vitest';
import { AMBANG_PRIORITAS_GABUNG, AMBANG_USULAN_GABUNG, similarity } from './kemiripan.js';

describe('similarity() - kemiripan lintas sumber bebas stopwords ID', () => {
  it('memberi skor >= 0.90 untuk tugas identik dengan kata henti berbeda', () => {
    const skor = similarity(
      {
        title: 'Kirim laporan ke dosen pembimbing',
        assigneeName: 'Dina',
        dueAt: '2026-12-20T09:00:00.000Z',
      },
      {
        title: 'Tolong kirim laporan untuk ke dosen pembimbing',
        assigneeName: 'Dina',
        dueAt: '2026-12-21T09:00:00.000Z',
      },
    );

    expect(skor).toBeGreaterThanOrEqual(AMBANG_PRIORITAS_GABUNG);
  });

  it('memberi skor di zona usulan (>= 0.72) untuk judul mirip dan di bawah ambang untuk topik berbeda', () => {
    const mirip = similarity(
      { title: 'Siapkan slide presentasi demo' },
      { title: 'Siapkan slide presentasi demo untuk besok' },
    );
    expect(mirip).toBeGreaterThanOrEqual(AMBANG_USULAN_GABUNG);

    const beda = similarity(
      {
        title: 'Bayar sewa genset panggung',
        assigneeName: 'Budi',
        dueAt: '2026-12-15T09:00:00.000Z',
      },
      {
        title: 'Revisi bab metodologi skripsi',
        assigneeName: 'Dina',
        dueAt: '2026-12-30T09:00:00.000Z',
      },
    );
    expect(beda).toBeLessThan(AMBANG_USULAN_GABUNG);
  });
});
