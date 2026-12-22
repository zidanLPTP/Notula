import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PenyediaTema } from '../../hooks/useTema.js';
import { HalamanPrivasi } from './HalamanPrivasi.js';

describe('HalamanPrivasi', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('merender halaman privasi dan menjalankan timer animasi tanpa error', () => {
    render(
      <MemoryRouter>
        <PenyediaTema>
          <HalamanPrivasi />
        </PenyediaTema>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Pemberitahuan Privasi' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1200);
    });

    expect(screen.getByRole('heading', { name: 'Pemberitahuan Privasi' })).toBeInTheDocument();
  });
});
