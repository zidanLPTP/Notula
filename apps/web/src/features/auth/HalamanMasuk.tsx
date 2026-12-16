import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash, FileText } from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { skemaMasuk, type MasukanMasuk } from '@notula/shared';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useMasuk } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanMasuk() {
  const navigasi = useNavigate();
  const masukMutation = useMasuk();
  const [lihatSandi, setLihatSandi] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MasukanMasuk>({
    resolver: zodResolver(skemaMasuk) as never,
    defaultValues: { email: '', password: '' },
  });

  const tanganiMasuk = async (data: MasukanMasuk) => {
    try {
      await masukMutation.mutateAsync(data);
      navigasi('/dashboard', { replace: true });
    } catch {
      // Galat ditampilkan lewat masukMutation.error.
    }
  };

  const pesanGalat =
    masukMutation.error instanceof GalatApi
      ? masukMutation.error.message
      : masukMutation.error
        ? 'Gagal masuk. Silakan coba lagi.'
        : null;

  return (
    <div className="grid min-h-screen bg-[var(--bg)] text-[var(--text)] lg:grid-cols-2">
      {/* Panel kiri berganti kontras saat tema Light/Dark ditukar */}
      <aside className="hidden flex-col justify-between bg-[var(--auth-contrast-bg)] p-10 text-[var(--auth-contrast-ink)] lg:flex">
        <Link
          to="/"
          className="font-display text-2xl font-semibold text-[var(--auth-contrast-ink)]"
        >
          <MerekNotula />
        </Link>

        <div className="my-auto max-w-lg space-y-8">
          <p className="font-display text-4xl leading-snug font-medium">
            {TEKS_UI.auth.kutipanMasuk}
          </p>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--text)]">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3 text-xs text-[var(--text-muted)]">
              <FileText size={15} />
              <span className="font-mono-notula">{TEKS_UI.publik.contohSumber}</span>
            </div>
            <div className="mt-3 space-y-2 text-xs leading-relaxed">
              <div className="flex gap-2.5">
                <span className="font-mono-notula text-[var(--text-muted)]">
                  {TEKS_UI.publik.barisContoh1Nomor}
                </span>
                <span>{TEKS_UI.publik.barisContoh1Teks}</span>
              </div>
              <div className="flex gap-2.5">
                <span className="font-mono-notula text-[var(--text-muted)]">
                  {TEKS_UI.publik.barisContoh2Nomor}
                </span>
                <span className="rounded bg-[var(--highlight)] px-1 text-[var(--highlight-ink)]">
                  {TEKS_UI.publik.barisContoh2Teks}
                </span>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <div>
                <p className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                  {TEKS_UI.publik.labelTindakLanjut} · {TEKS_UI.publik.refTindakLanjut}
                </p>
                <p className="mt-0.5 text-xs font-semibold">{TEKS_UI.publik.judulContohKartu}</p>
              </div>
              <span className="rounded border border-[var(--success)] bg-[var(--success-soft)] px-2 py-0.5 font-mono-notula text-[11px] text-[var(--success)]">
                {TEKS_UI.publik.stempelDiterima}
              </span>
            </div>
          </div>
        </div>

        <span className="text-xs text-[var(--auth-contrast-ink)]/70">
          {TEKS_UI.auth.edisiFooter}
        </span>
      </aside>

      {/* Panel kanan formulir */}
      <main className="flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between">
          <Link to="/" className="font-display text-xl font-semibold text-[var(--text)] lg:hidden">
            <MerekNotula />
          </Link>
          <div className="ml-auto">
            <TombolTema />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
          <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.auth.judulMasuk}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.subjudulMasuk}</p>

          <form onSubmit={handleSubmit(tanganiMasuk)} className="mt-6 space-y-4">
            {pesanGalat ? (
              <div
                role="alert"
                className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
              >
                {pesanGalat}
              </div>
            ) : null}

            <div>
              <label htmlFor="masuk-email" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.auth.labelEmail}
              </label>
              <input
                id="masuk-email"
                type="email"
                autoComplete="email"
                placeholder={TEKS_UI.auth.placeholderEmail}
                aria-describedby={errors.email ? 'masuk-email-galat' : undefined}
                {...register('email')}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
              />
              {errors.email ? (
                <p id="masuk-email-galat" className="mt-1 text-xs text-[var(--danger)]">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="masuk-sandi" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.auth.labelSandi}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="masuk-sandi"
                  type={lihatSandi ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={TEKS_UI.auth.placeholderSandiMasuk}
                  aria-describedby={errors.password ? 'masuk-sandi-galat' : undefined}
                  {...register('password')}
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-10 pl-3 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
                />
                <button
                  type="button"
                  onClick={() => setLihatSandi((v) => !v)}
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  {lihatSandi ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {errors.password ? (
                <p id="masuk-sandi-galat" className="mt-1 text-xs text-[var(--danger)]">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={masukMutation.isPending}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
            >
              {TEKS_UI.auth.tombolMasuk}
            </button>
          </form>

          <p className="mt-5 border-t border-[var(--border)] pt-4 text-center text-sm text-[var(--text-muted)]">
            {TEKS_UI.auth.belumPunyaAkun}{' '}
            <Link to="/register" className="font-medium text-[var(--info)] hover:underline">
              {TEKS_UI.auth.tautanDaftar}
            </Link>
          </p>
        </div>

        <div />
      </main>
    </div>
  );
}
