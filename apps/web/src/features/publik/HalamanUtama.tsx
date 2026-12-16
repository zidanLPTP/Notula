import { FileText, CheckSquare, CalendarBlank, ArrowRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanUtama() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link
            to="/"
            className="font-display text-2xl font-semibold tracking-tight text-[var(--text)]"
          >
            <MerekNotula />
          </Link>

          <nav
            aria-label="Navigasi utama"
            className="hidden items-center gap-6 text-sm text-[var(--text-muted)] md:flex"
          >
            <a href="#alur-kerja" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.tautanAlur}
            </a>
            <a href="#fitur-kalender" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.tautanRuang}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <TombolTema />
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center rounded-lg px-3 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.publik.tautanMasuk}
            </Link>
            <Link
              to="/register"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.publik.ctaCoba}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          <div className="lg:col-span-6">
            <h1 className="font-display text-4xl leading-tight font-medium tracking-tight text-[var(--text)] sm:text-5xl">
              {TEKS_UI.publik.heroJudulSebelum}
              <em className="italic">{TEKS_UI.publik.heroJudulAksen}</em>
              {TEKS_UI.publik.heroJudulSesudah}
            </h1>
            <p className="mt-5 max-w-[54ch] text-base leading-relaxed text-[var(--text-muted)]">
              {TEKS_UI.publik.heroSubjudul}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                <span>{TEKS_UI.publik.ctaUtama}</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
              >
                {TEKS_UI.publik.tautanMasuk}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3 text-xs text-[var(--text-muted)]">
                <FileText size={16} />
                <span className="font-mono-notula">{TEKS_UI.publik.contohSumber}</span>
              </div>

              <div className="mt-4 space-y-3 text-sm leading-relaxed">
                <div className="flex gap-3">
                  <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                    {TEKS_UI.publik.barisContoh1Nomor}
                  </span>
                  <p className="text-[var(--text)]">{TEKS_UI.publik.barisContoh1Teks}</p>
                </div>
                <div className="flex gap-3">
                  <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                    {TEKS_UI.publik.barisContoh2Nomor}
                  </span>
                  <p className="rounded bg-[var(--highlight)] px-1.5 py-0.5 text-[var(--highlight-ink)]">
                    {TEKS_UI.publik.barisContoh2Teks}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
                <div>
                  <p className="font-mono-notula text-xs text-[var(--text-muted)]">
                    {TEKS_UI.publik.labelTindakLanjut} · {TEKS_UI.publik.refTindakLanjut}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[var(--text)]">
                    {TEKS_UI.publik.judulContohKartu}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {TEKS_UI.publik.tenggatContohKartu}
                  </p>
                </div>
                <span className="rounded border border-[var(--success)] bg-[var(--success-soft)] px-2.5 py-1 font-mono-notula text-xs font-medium text-[var(--success)]">
                  {TEKS_UI.publik.stempelDiterima}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section
          id="alur-kerja"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-14"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="text-xl font-semibold text-[var(--text)]">{TEKS_UI.publik.blokJudul}</h2>
            <div id="fitur-kalender" className="mt-8 grid gap-5 md:grid-cols-3">
              <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <FileText size={22} className="text-[var(--text)]" />
                <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.blok1Judul}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.blok1Isi}
                </p>
              </article>

              <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <CheckSquare size={22} className="text-[var(--text)]" />
                <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.blok2Judul}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.blok2Isi}
                </p>
              </article>

              <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
                <CalendarBlank size={22} className="text-[var(--text)]" />
                <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                  {TEKS_UI.publik.blok3Judul}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                  {TEKS_UI.publik.blok3Isi}
                </p>
              </article>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-[var(--text-muted)] sm:px-6">
          <span className="font-display text-lg font-medium text-[var(--text)]">
            {TEKS_UI.merek}
          </span>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerPrivasi}
            </Link>
            <a href="/api/docs" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerDocs}
            </a>
            <span>{TEKS_UI.publik.footerHak}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
