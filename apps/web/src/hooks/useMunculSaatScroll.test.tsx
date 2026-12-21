import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMunculSaatScroll } from './useMunculSaatScroll.js';

function KomponenUji() {
  const { ref, className } = useMunculSaatScroll<HTMLElement>();
  return (
    <section ref={ref} data-testid="bagian" className={className}>
      Konten uji
    </section>
  );
}

describe('useMunculSaatScroll', () => {
  const ioAsli = window.IntersectionObserver;
  const mmAsli = window.matchMedia;

  afterEach(() => {
    window.IntersectionObserver = ioAsli;
    window.matchMedia = mmAsli;
    vi.restoreAllMocks();
  });

  it('tetap terlihat tanpa class sembunyi bila IntersectionObserver tidak tersedia', () => {
    // @ts-expect-error sengaja menghapus untuk menguji fallback
    window.IntersectionObserver = undefined;
    render(<KomponenUji />);
    expect(screen.getByTestId('bagian').className).toBe('');
  });

  it('tetap terlihat tanpa animasi bila prefers-reduced-motion aktif', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    const observeMock = vi.fn();
    window.IntersectionObserver = vi.fn().mockImplementation(() => ({
      observe: observeMock,
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    }));
    render(<KomponenUji />);
    expect(screen.getByTestId('bagian').className).toBe('');
    expect(observeMock).not.toHaveBeenCalled();
  });

  it('tetap terlihat bila elemen sudah berada di atas lipatan viewport', () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 300,
      left: 0,
      right: 500,
      width: 500,
      height: 200,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    window.IntersectionObserver = vi.fn().mockImplementation(() => ({
      observe: vi.fn(),
      unobserve: vi.fn(),
      disconnect: vi.fn(),
    }));
    render(<KomponenUji />);
    expect(screen.getByTestId('bagian').className).toBe('');
  });
});
