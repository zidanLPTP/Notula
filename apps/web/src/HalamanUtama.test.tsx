import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AnimasiLottie } from './components/AnimasiLottie.js';
import { TombolTema } from './components/TombolTema.js';
import { HalamanUtama } from './features/publik/HalamanUtama.js';
import { PenyediaTema } from './hooks/useTema.js';

describe('Antarmuka Web Notula', () => {
  it('merender Landing Page tanpa badge AI atau istilah teknis rumit', () => {
    const { container } = render(
      <PenyediaTema>
        <MemoryRouter>
          <HalamanUtama />
        </MemoryRouter>
      </PenyediaTema>,
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const seluruhTeks = container.textContent ?? '';
    expect(seluruhTeks).not.toMatch(/\b(AI|NLP|LLM|WASM)\b/);
  });

  it('merender komponen AnimasiLottie melalui mock Vitest jsdom dengan aman', () => {
    render(<AnimasiLottie jenis="catatan" label="Kucing mencatat" />);
    expect(screen.getByTestId('animasi-lottie-mock')).toHaveAttribute(
      'aria-label',
      'Kucing mencatat',
    );
  });

  it('mengubah atribut data-theme antara light dan dark saat tombol tema ditekan', () => {
    render(
      <PenyediaTema>
        <TombolTema />
      </PenyediaTema>,
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    fireEvent.click(screen.getByRole('button', { name: 'Ganti tampilan terang atau gelap' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
