import { Link } from 'react-router-dom';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanTidakDitemukan() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 text-center text-[var(--text)]">
      <div className="max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8">
        <AnimasiLottie jenis="bingung" label={TEKS_UI.galat.notFoundJudul} ukuran={96} />
        <p className="mt-3 font-mono-notula text-xs text-[var(--text-muted)]">404</p>
        <h1 className="mt-1 text-2xl font-semibold">{TEKS_UI.galat.notFoundJudul}</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.galat.notFoundIsi}</p>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
        >
          {TEKS_UI.galat.notFoundTombol}
        </Link>
      </div>
    </main>
  );
}
