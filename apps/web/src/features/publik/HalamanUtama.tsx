import { ArrowRight } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import chatHeroSvg from '../../aset/chat-hero.svg';
import sumberAudioSvg from '../../aset/sumber-audio.svg';
import sumberTextSvg from '../../aset/sumber-text.svg';
import { DemoAlurNotula } from '../../components/DemoAlurNotula.js';
import { MerekNotula } from '../../components/MerekNotula.js';
import { SorotanFiturNotula } from '../../components/SorotanFiturNotula.js';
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
            <a href="#dua-sumber" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.tautanAlur}
            </a>
            <a href="#sorotan-fitur" className="hover:text-[var(--text)]">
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
        {/* 1. Hero (dipertahankan seperti biasa) */}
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

        {/* 2. Dua Sumber Masukan, Satu Alur Kerja (Teks & Rekaman Suara) */}
        <section
          id="dua-sumber"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-14 sm:py-16"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.duaSumberJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.duaSumberSubjudul}
              </p>
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <img
                src={sumberTextSvg}
                alt="Catatan Teks: kenali pola chat otomatis, lewati pesan sistem, dan ubah tenggat lokal menjadi tanggal pasti"
                className="w-full"
              />
              <img
                src={sumberAudioSvg}
                alt="Rekaman Suara: transkrip langsung di perangkatmu dan sunting salah dengar nama sebelum diekstrak"
                className="w-full"
              />
            </div>
          </div>
        </section>

        {/* 3. Demo Alur 4 Langkah (dipertahankan tanpa diubah) */}
        <section id="alur-kerja" className="border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <DemoAlurNotula />
          </div>
        </section>

        {/* 4. Sorotan Fitur Utama (Animasi Interaktif Gaya Komik) */}
        <section
          id="sorotan-fitur"
          className="border-t border-[var(--border)] bg-[var(--surface-2)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.sorotanJudul}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.sorotanSubjudul}
              </p>
            </div>

            <SorotanFiturNotula />
          </div>
        </section>

        {/* 5. Perbandingan yang Sepadan (Apple-to-Apples) */}
        <section className="border-t border-[var(--border)] bg-[var(--bg)] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
                {TEKS_UI.publik.tabelBandingJudul}
              </h2>
              <p className="mt-2 text-sm text-[var(--text-muted)] sm:text-base">
                {TEKS_UI.publik.tabelBandingSubjudul}
              </p>
            </div>

            <div className="mt-8 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs font-semibold text-[var(--text)]">
                    <th className="px-4 py-3.5">{TEKS_UI.publik.tabelBandingKolom[0]}</th>
                    <th className="px-4 py-3.5 text-[var(--text-muted)]">
                      {TEKS_UI.publik.tabelBandingKolom[1]}
                    </th>
                    <th className="px-4 py-3.5 text-[var(--text-muted)]">
                      {TEKS_UI.publik.tabelBandingKolom[2]}
                    </th>
                    <th className="border-l border-[var(--border)] bg-[var(--surface)] px-4 py-3.5 font-display text-base">
                      Notula<span className="text-[var(--brand-dot)]">.</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {TEKS_UI.publik.tabelBandingBaris.map((baris) => (
                    <tr key={baris.aspek} className="align-top">
                      <th scope="row" className="px-4 py-3.5 font-medium text-[var(--text)]">
                        {baris.aspek}
                      </th>
                      <td className="px-4 py-3.5 text-[var(--text-muted)]">{baris.manual}</td>
                      <td className="px-4 py-3.5 text-[var(--text-muted)]">{baris.bot}</td>
                      <td className="border-l border-[var(--border)] bg-[var(--surface-2)]/50 px-4 py-3.5 font-medium text-[var(--text)]">
                        {baris.notula}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 6. Penutup: Tombol CTA + Watermark Raksasa Notula. */}
        <section className="overflow-hidden bg-[var(--bg)] pt-6 sm:pt-10">
          <div className="mx-auto flex max-w-6xl flex-col items-center px-4 text-center sm:px-6">
            <Link
              to="/register"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[var(--action)] px-6 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              <span>{TEKS_UI.publik.ctaUtama}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
          <div
            aria-hidden="true"
            className="penutup-watermark mt-10 w-full px-2 text-center text-[clamp(5.2rem,22vw,16rem)]"
          >
            Notula<span className="text-[var(--brand-dot)]">.</span>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--border)] bg-[var(--bg)] py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-[var(--text-muted)] sm:px-6">
          <span>{TEKS_UI.publik.footerHak}</span>
          <div className="flex items-center gap-5">
            <Link to="/privacy" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerPrivasi}
            </Link>
            <a href="/api/docs" className="hover:text-[var(--text)]">
              {TEKS_UI.publik.footerDocs}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
