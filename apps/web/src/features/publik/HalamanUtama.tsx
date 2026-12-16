import { FileText, CheckSquare, CalendarBlank, ArrowRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import chatHeroSvg from '../../aset/chat-hero.svg';
import { DemoAlurNotula } from '../../components/DemoAlurNotula.js';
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
              <em className="font-display italic">
                {TEKS_UI.publik.heroJudulMerek}
                <span className="text-[var(--brand-dot)]">.</span>
              </em>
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
            </div>
          </div>

          <div className="lg:col-span-6">
            <img
              src={chatHeroSvg}
              alt="Pratinjau percakapan tim yang diubah menjadi tindak lanjut di Notula"
              className="w-full"
            />
          </div>
        </section>

        <section
          id="alur-kerja"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <DemoAlurNotula />

            <div className="mt-16 border-t border-[var(--border)] pt-12">
              <h2 className="text-xl font-semibold text-[var(--text)]">
                {TEKS_UI.publik.blokJudul}
              </h2>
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

            <div className="mt-14 border-t border-[var(--border)] pt-12">
              <h2 className="text-xl font-semibold text-[var(--text)]">
                {TEKS_UI.publik.bandingJudul}
              </h2>
              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <article className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
                  <h3 className="text-base font-semibold text-[var(--text)]">
                    {TEKS_UI.publik.bandingCatatanJudul}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.bandingCatatanIsi}
                  </p>
                </article>
                <article className="rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-6">
                  <h3 className="font-display text-lg font-semibold text-[var(--text)]">
                    Notula<span className="text-[var(--brand-dot)]">.</span>
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)]">
                    {TEKS_UI.publik.bandingNotulaIsi}
                  </p>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-[var(--text-muted)] sm:px-6">
          <span className="font-display text-lg font-medium text-[var(--text)]">
            <MerekNotula />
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
