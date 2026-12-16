import { useEffect, useState } from 'react';
import { LottieLight } from 'lottie-react';
import kucingCatatan from '../aset/lottie/kucing-catatan.json';
import kucingBingung from '../aset/lottie/kucing-bingung.json';

type JenisAnimasiKucing = 'catatan' | 'bingung';

const PETA_ASET: Record<JenisAnimasiKucing, object> = {
  catatan: kucingCatatan,
  bingung: kucingBingung,
};

export function AnimasiLottie({
  jenis,
  label,
  ukuran = 88,
}: {
  jenis: JenisAnimasiKucing;
  label: string;
  ukuran?: number;
}) {
  const [kurangiGerak, setKurangiGerak] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    setKurangiGerak(media.matches);
    const dengarkan = (e: MediaQueryListEvent) => setKurangiGerak(e.matches);
    media.addEventListener('change', dengarkan);
    return () => media.removeEventListener('change', dengarkan);
  }, []);

  return (
    <div
      style={{ width: ukuran, height: ukuran }}
      className="animasi-kucing-tinta mx-auto flex items-center justify-center"
      data-animasi={jenis}
    >
      <LottieLight
        src={PETA_ASET[jenis]}
        loop={!kurangiGerak}
        autoplay={!kurangiGerak}
        aria-label={label}
        className="h-full w-full"
      />
    </div>
  );
}
