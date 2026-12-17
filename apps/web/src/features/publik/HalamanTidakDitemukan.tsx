import { Link } from 'react-router-dom';
import { ResponStatus } from '../../components/ilustrasi/ResponStatus.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanTidakDitemukan() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8 text-center text-[var(--text)]">
      <ResponStatus
        status="404"
        tagJudul="h1"
        judul={TEKS_UI.galat.notFoundJudul}
        deskripsi={TEKS_UI.responStatus['404'].isi}
      >
        <Link
          to="/"
          className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
        >
          {TEKS_UI.galat.notFoundTombol}
        </Link>
      </ResponStatus>
    </main>
  );
}
