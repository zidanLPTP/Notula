import { flushSync } from 'react-dom';

const JUMLAH_TITIK_POLIGON = 60;
const JUMLAH_FRAME_TRANSISI = 10;
const DURASI_TUMPAHAN_MS = 580;

let transisiAktif: ViewTransition | null = null;

/**
 * Menghasilkan clip-path polygon radial bergelombang organik menyerupai tumpahan tinta.
 * Nilai minimum faktor gelombang >= 0.78 sehingga radius akhir >= 1.35 * maxRadius
 * selalu menutup seluruh sudut viewport tanpa menyisakan warna tema lama.
 */
export function buatPoligonTumpahanTinta(
  cx: number,
  cy: number,
  radiusDasar: number,
  putaranRad = 0,
  jumlahTitik = JUMLAH_TITIK_POLIGON,
): string {
  const titik: string[] = [];
  for (let i = 0; i < jumlahTitik; i += 1) {
    const sudut = (i / jumlahTitik) * Math.PI * 2;
    const gelombang =
      0.075 * Math.sin(3 * sudut + putaranRad * 1.1) +
      0.055 * Math.cos(5 * sudut - putaranRad * 1.7) +
      0.035 * Math.sin(7 * sudut + putaranRad * 0.7) +
      0.035 * Math.cos(2 * sudut + putaranRad * 0.4);
    const r = Math.max(0, radiusDasar * (1 + gelombang));
    const x = (cx + Math.cos(sudut) * r).toFixed(1);
    const y = (cy + Math.sin(sudut) * r).toFixed(1);
    titik.push(`${x}px ${y}px`);
  }
  return `polygon(${titik.join(', ')})`;
}

export function buatFrameTumpahanTinta(
  cx: number,
  cy: number,
  lebarViewport: number,
  tinggiViewport: number,
): string[] {
  const maxRadius = Math.hypot(
    Math.max(cx, lebarViewport - cx),
    Math.max(cy, tinggiViewport - cy),
  );
  const radiusAkhir = maxRadius * 1.38;
  const frames: string[] = [];

  for (let step = 0; step <= JUMLAH_FRAME_TRANSISI; step += 1) {
    const t = step / JUMLAH_FRAME_TRANSISI;
    const r = radiusAkhir * t;
    const putaran = 0.24 * t;
    frames.push(buatPoligonTumpahanTinta(cx, cy, r, putaran));
  }
  return frames;
}

export function jalankanTransisiTemaTinta(opsi: {
  asalEl?: HTMLElement | null;
  ubahTema: () => void;
}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    opsi.ubahTema();
    return;
  }

  const hematGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const dukungViewTransition = typeof document.startViewTransition === 'function';

  if (hematGerak || !dukungViewTransition) {
    opsi.ubahTema();
    return;
  }

  if (transisiAktif) {
    try {
      transisiAktif.skipTransition();
    } catch {
      // Abaikan bila transisi sebelumnya sudah selesai
    }
    transisiAktif = null;
  }

  const rect = opsi.asalEl?.getBoundingClientRect();
  const cx = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const cy = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
  const frames = buatFrameTumpahanTinta(cx, cy, window.innerWidth, window.innerHeight);

  const root = document.documentElement;
  root.classList.add('tema-transisi-tinta');

  const vt = document.startViewTransition(() => {
    flushSync(() => {
      opsi.ubahTema();
    });
  });
  transisiAktif = vt;

  void vt.ready
    .then(() => {
      root.animate(
        { clipPath: frames },
        {
          duration: DURASI_TUMPAHAN_MS,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
          fill: 'forwards',
        },
      );
    })
    .catch(() => {
      // Abaikan pembatalan transisi akibat klik cepat berulang
    });

  void vt.finished.finally(() => {
    if (transisiAktif === vt) {
      root.classList.remove('tema-transisi-tinta');
      transisiAktif = null;
    }
  });
}
