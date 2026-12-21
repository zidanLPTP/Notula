import { useEffect, useRef, useState } from 'react';

export interface HasilMunculSaatScroll<T extends HTMLElement = HTMLElement> {
  ref: React.RefObject<T | null>;
  className: string;
}

/**
 * Progressive-enhancement scroll reveal:
 * - Default selalu terlihat (`opacity: 1`) untuk keamanan SEO, no-JS, dan cetak.
 * - Efek sembunyi-lalu-muncul hanya aktif bila IntersectionObserver tersedia,
 *   `prefers-reduced-motion` tidak aktif, dan elemen mulai di bawah lipatan layar.
 */
export function useMunculSaatScroll<T extends HTMLElement = HTMLElement>(): HasilMunculSaatScroll<T> {
  const ref = useRef<T | null>(null);
  const [status, setStatus] = useState<'default' | 'siap' | 'tampil'>('default');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined') return;
    if (typeof window.IntersectionObserver !== 'function') return;

    const kurangiGerak =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (kurangiGerak) return;

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight) {
      return;
    }

    setStatus('siap');

    const observer = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
            setStatus('tampil');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px' },
    );

    const cekScroll = () => {
      if (el.getBoundingClientRect().top <= window.innerHeight) {
        setStatus('tampil');
        observer.unobserve(el);
        window.removeEventListener('scroll', cekScroll);
      }
    };

    observer.observe(el);
    window.addEventListener('scroll', cekScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', cekScroll);
    };
  }, []);

  const className =
    status === 'siap'
      ? 'notula-scroll-siap'
      : status === 'tampil'
        ? 'notula-scroll-tampil'
        : '';

  return { ref, className };
}
