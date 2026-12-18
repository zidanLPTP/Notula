import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AnimasiLottie } from './components/AnimasiLottie.js';
import { ResponStatus } from './components/ilustrasi/ResponStatus.js';
import { TombolTema } from './components/TombolTema.js';
import { HalamanUtama } from './features/publik/HalamanUtama.js';
import { HalamanTambahSumber } from './features/sumber/HalamanTambahSumber.js';
import { PenyediaTema } from './hooks/useTema.js';
import { MockAdapterSTT } from './lib/stt-mock.js';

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
    fireEvent.click(screen.getByRole('button', { name: 'Ubah ke mode gelap' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Ubah ke mode terang' })).toBeInTheDocument();
  });

  it('menampilkan tepat 2 tab (Teks dan Audio) serta peringatan UU PDP di Tambah Sumber', () => {
    const klien = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={klien}>
        <PenyediaTema>
          <MemoryRouter initialEntries={['/projects/p-1/sources/new']}>
            <Routes>
              <Route path="/projects/:id/sources/new" element={<HalamanTambahSumber />} />
            </Routes>
          </MemoryRouter>
        </PenyediaTema>
      </QueryClientProvider>,
    );

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent('Teks');
    expect(tabs[1]).toHaveTextContent('Audio');

    fireEvent.click(tabs[1]!);
    expect(
      screen.getByText(/Pastikan peserta rapat mengetahui dan menyetujui perekaman suara/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Catatan suara pribadi/i)).toBeInTheDocument();

    const seluruhTeks = container.textContent ?? '';
    expect(seluruhTeks).not.toMatch(/\b(AI|NLP|LLM|WASM)\b/);
  });

  it('MockAdapterSTT memvalidasi berkas audio dan mengurai transkrip SRT', async () => {
    const stt = new MockAdapterSTT();
    const audioValid = new File([new Uint8Array([1, 2, 3, 4])], 'rapat.wav', {
      type: 'audio/wav',
    });
    const hasil = await stt.transkripsiAudio(audioValid);
    expect(hasil.has_speakers).toBe(false);
    expect(hasil.segments.length).toBeGreaterThanOrEqual(3);

    const srt = '1\n00:00:01,000 --> 00:00:04,000\nRingkasan rapat mingguan.\n';
    const hasilSrt = stt.imporTranskrip('rapat.srt', srt);
    expect(hasilSrt.has_speakers).toBe(false);
    expect(hasilSrt.segments[0]?.start_ms).toBe(1000);
  });

  it('merender ResponStatus 404 (4-kardus-4) dan varian status server dengan bahasa ramah', () => {
    const { rerender } = render(<ResponStatus status="404" tagJudul="h1" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Halaman ini sepertinya sudah kabur...',
    );
    expect(screen.getByText('404')).toBeInTheDocument();

    rerender(<ResponStatus status="401" />);
    expect(screen.getByText('Eh, kamu siapa? Aku belum kenal nih!')).toBeInTheDocument();

    rerender(<ResponStatus status="502" />);
    expect(screen.getByText('Notula sedang istirahat sebentar.')).toBeInTheDocument();

    rerender(<ResponStatus status="offline" />);
    expect(screen.getByText('OFFLINE')).toBeInTheDocument();
  });
});
