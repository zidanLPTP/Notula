import { describe, expect, it } from 'vitest';
import { VERSI_MESIN_NLP, cekKesiapanMesinNlp } from './index.js';

describe('Fondasi paket @notula/nlp', () => {
  it('menerima parameter acuan waktu deterministik tanpa membaca jam sistem', () => {
    const acuan = new Date('2026-12-14T09:00:00.000Z');
    const hasil = cekKesiapanMesinNlp({ anchor: acuan, tz: 'Asia/Jakarta' });
    expect(hasil.versi).toBe(VERSI_MESIN_NLP);
    expect(hasil.anchorIso).toBe('2026-12-14T09:00:00.000Z');
    expect(hasil.tz).toBe('Asia/Jakarta');
  });
});
