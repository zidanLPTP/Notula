import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TeksKetik } from './TeksKetik.js';

describe('TeksKetik', () => {
  const mmAsli = window.matchMedia;

  afterEach(() => {
    window.matchMedia = mmAsli;
    vi.restoreAllMocks();
  });

  it('menyimpan teks penuh untuk pembaca layar dan langsung tampil penuh saat prefers-reduced-motion aktif', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const { container } = render(<TeksKetik teks="Ubah diskusi panjang jadi rencana kerja" />);
    expect(screen.getAllByText('Ubah diskusi panjang jadi rencana kerja').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('.notula-kursor-ketik')).toBeNull();
  });

  it('menjaga teks penuh tetap terbaca lewat sr-only dan spacer invisible (zero-CLS)', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const { container } = render(<TeksKetik teks="Halo dunia Notula" jedaAwalMs={500} />);
    expect(container.querySelector('.sr-only')?.textContent).toBe('Halo dunia Notula');
    expect(container.querySelector('.invisible')?.textContent).toBe('Halo dunia Notula');
  });
});
