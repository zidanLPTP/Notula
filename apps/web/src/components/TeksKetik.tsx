import { useEffect, useState, type ReactNode } from 'react';

export interface PropsTeksKetik {
  teks: string;
  msPerKarakter?: number;
  jedaAwalMs?: number;
  className?: string;
  renderTeks?: (potongan: string) => ReactNode;
}

function cekKurangiGerak(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Efek teks diketik bertahap yang zero-CLS, aksesibel pembaca layar, dan aman SEO.
 * Lapisan spacer tak terlihat mengunci tinggi/lebar sejak awal agar tata letak tidak melompat.
 */
export function TeksKetik({
  teks,
  msPerKarakter = 28,
  jedaAwalMs = 0,
  className = '',
  renderTeks,
}: PropsTeksKetik) {
  const [panjang, setPanjang] = useState<number>(() => (cekKurangiGerak() ? teks.length : 0));
  const [aktif, setAktif] = useState<boolean>(false);

  useEffect(() => {
    if (cekKurangiGerak()) {
      setPanjang(teks.length);
      setAktif(false);
      return;
    }

    setPanjang(0);
    setAktif(false);

    let intervalId: number | undefined;
    const mulaiTimer = window.setTimeout(() => {
      setAktif(true);
      let indeks = 0;
      intervalId = window.setInterval(() => {
        indeks += 1;
        setPanjang(indeks);
        if (indeks >= teks.length && intervalId !== undefined) {
          window.clearInterval(intervalId);
          setAktif(false);
        }
      }, msPerKarakter);
    }, jedaAwalMs);

    return () => {
      window.clearTimeout(mulaiTimer);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, [teks, msPerKarakter, jedaAwalMs]);

  const sudahSelesai = panjang >= teks.length;
  const teksTampil = sudahSelesai ? teks : teks.slice(0, panjang);

  return (
    <span className={`relative inline-block ${className}`}>
      <span className="sr-only">{teks}</span>
      <span className="invisible select-none" aria-hidden="true">
        {renderTeks ? renderTeks(teks) : teks}
      </span>
      <span className="pointer-events-none absolute inset-0" aria-hidden="true">
        {renderTeks ? renderTeks(teksTampil) : teksTampil}
        {aktif && !sudahSelesai ? <span className="notula-kursor-ketik" /> : null}
      </span>
    </span>
  );
}
