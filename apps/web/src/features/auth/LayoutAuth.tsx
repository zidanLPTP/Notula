import { ArrowLeft, Checks, Kanban, UploadSimple } from '@phosphor-icons/react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import chatHeroSvg from '../../aset/chat-hero.svg';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { TEKS_UI } from '../../strings/id.js';
import '../../styles/auth-transisi.css';

export function LayoutAuth() {
  const lokasi = useLocation();
  const adalahDaftar = lokasi.pathname === '/register';

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[var(--bg)] text-[var(--text)] lg:grid lg:grid-cols-2">
      {/* Panel Kontras Meluncur (Desktop >= 1024px) */}
      <aside
        className={`auth-panel-kontras hidden flex-col justify-between bg-[var(--auth-contrast-bg)] p-10 text-[var(--auth-contrast-ink)] lg:absolute lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-1/2 ${
          adalahDaftar ? 'ke-kanan' : 'ke-kiri'
        }`}
      >
        <Link
          to="/"
          className="font-display text-2xl font-semibold text-[var(--auth-contrast-ink)]"
        >
          <MerekNotula />
        </Link>

        {/* Crossfade konten panel kontras antara /login dan /register */}
        <div className="relative my-auto grid w-full max-w-lg items-center">
          <div
            aria-hidden={adalahDaftar}
            className={`auth-panel-lapis col-start-1 row-start-1 space-y-8 ${
              adalahDaftar ? 'sembunyi' : 'tampil'
            }`}
          >
            <p className="font-display text-4xl leading-snug font-medium">
              {TEKS_UI.auth.kutipanMasuk}
            </p>
            <img
              src={chatHeroSvg}
              alt="Pratinjau percakapan tim yang diubah menjadi tindak lanjut di Notula"
              className="w-full"
            />
          </div>

          <div
            aria-hidden={!adalahDaftar}
            className={`auth-panel-lapis col-start-1 row-start-1 ${
              adalahDaftar ? 'tampil' : 'sembunyi'
            }`}
          >
            <p className="font-display text-4xl leading-snug font-medium">
              &ldquo;{TEKS_UI.auth.kutipanDaftar}&rdquo;
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[var(--auth-contrast-ink)]/75">
              {TEKS_UI.auth.subKutipanDaftar}
            </p>

            <div className="mt-10 border-t border-[var(--auth-contrast-ink)]/15 pt-6">
              <p className="font-mono-notula text-[11px] tracking-wider text-[var(--auth-contrast-ink)]/65">
                {TEKS_UI.auth.judulLangkah}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-lg border border-[var(--auth-contrast-ink)]/15 p-3">
                  <div className="flex items-center justify-between text-[var(--auth-contrast-ink)]/70">
                    <span className="font-mono-notula text-xs">01</span>
                    <UploadSimple size={15} />
                  </div>
                  <p className="mt-3 text-xs leading-snug font-medium">{TEKS_UI.auth.langkah1}</p>
                </div>
                <div className="rounded-lg border border-[var(--auth-contrast-ink)]/15 p-3">
                  <div className="flex items-center justify-between text-[var(--auth-contrast-ink)]/70">
                    <span className="font-mono-notula text-xs">02</span>
                    <Checks size={15} />
                  </div>
                  <p className="mt-3 text-xs leading-snug font-medium">{TEKS_UI.auth.langkah2}</p>
                </div>
                <div className="rounded-lg border border-[var(--auth-contrast-ink)]/15 p-3">
                  <div className="flex items-center justify-between text-[var(--auth-contrast-ink)]/70">
                    <span className="font-mono-notula text-xs">03</span>
                    <Kanban size={15} />
                  </div>
                  <p className="mt-3 text-xs leading-snug font-medium">{TEKS_UI.auth.langkah3}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <span className="text-xs text-[var(--auth-contrast-ink)]/70">
          {TEKS_UI.auth.edisiFooter}
        </span>
      </aside>

      {/* Kolom Formulir Aktif */}
      <main
        className={`flex min-h-screen flex-col justify-between p-6 sm:p-10 ${
          adalahDaftar ? 'lg:col-start-1' : 'lg:col-start-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <Link to="/" className="font-display text-xl font-semibold text-[var(--text)] lg:hidden">
            <MerekNotula />
          </Link>
          <Link
            to="/"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <ArrowLeft size={14} />
            <span>{TEKS_UI.privasi.kembali}</span>
          </Link>
          <div className="ml-auto">
            <TombolTema />
          </div>
        </div>

        <div key={lokasi.pathname} className="auth-form-masuk mx-auto my-auto w-full max-w-md">
          <Outlet />
        </div>

        <div />
      </main>
    </div>
  );
}
