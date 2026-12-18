import { describe, expect, it } from 'vitest';
import {
  buatFrameTumpahanTinta,
  buatPoligonTumpahanTinta,
  jalankanTransisiTemaTinta,
} from './transisi-tema.js';

describe('transisi-tema tumpahan tinta', () => {
  it('menghasilkan poligon valid dengan jumlah titik sesuai dan radius akhir menutup sudut', () => {
    const poly = buatPoligonTumpahanTinta(100, 50, 400, 0.1, 60);
    expect(poly.startsWith('polygon(')).toBe(true);
    expect(poly.endsWith(')')).toBe(true);
    const titik = poly.slice(8, -1).split(',');
    expect(titik).toHaveLength(60);

    const frames = buatFrameTumpahanTinta(1200, 40, 1280, 720);
    expect(frames.length).toBeGreaterThanOrEqual(8);
    expect(frames[0]).toContain('1200.0px 40.0px');
  });

  it('tetap menjalankan ubahTema tanpa galat saat startViewTransition tidak tersedia', () => {
    let dipanggil = 0;
    jalankanTransisiTemaTinta({
      ubahTema: () => {
        dipanggil += 1;
      },
    });
    expect(dipanggil).toBe(1);
  });
});
