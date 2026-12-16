import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Eye,
  EyeSlash,
  ArrowRight,
  UploadSimple,
  Checks,
  Kanban,
} from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { skemaDaftar, type MasukanDaftar } from '@notula/shared';
import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useDaftar } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanDaftar() {
  const navigasi = useNavigate();
  const daftarMutation = useDaftar();
  const [lihatSandi, setLihatSandi] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MasukanDaftar>({
    resolver: zodResolver(skemaDaftar) as never,
    defaultValues: { name: '', email: '', password: '' },
  });

  const tanganiDaftar = async (data: MasukanDaftar) => {
    try {
      await daftarMutation.mutateAsync(data);
      navigasi('/dashboard', { replace: true });
    } catch {
      // Galat ditampilkan lewat daftarMutation.error.
    }
  };

  const pesanGalat =
    daftarMutation.error instanceof GalatApi
      ? daftarMutation.error.message
      : daftarMutation.error
        ? 'Gagal membuat akun. Silakan coba lagi.'
        : null;

  return (
    <div className="grid min-h-screen bg-[var(--bg)] text-[var(--text)] lg:grid-cols-2">
      {/* Panel kiri formulir daftar */}
      <main className="flex flex-col justify-between p-6 sm:p-10">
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

        <div className="mx-auto my-auto w-full max-w-md rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
          <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.auth.judulDaftar}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.subjudulDaftar}</p>

          <form onSubmit={handleSubmit(tanganiDaftar)} className="mt-6 space-y-4">
            {pesanGalat ? (
              <div
                role="alert"
                className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
              >
                {pesanGalat}
              </div>
            ) : null}

            <div>
              <label htmlFor="daftar-nama" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.auth.labelNama}
              </label>
              <input
                id="daftar-nama"
                type="text"
                autoComplete="name"
                placeholder={TEKS_UI.auth.placeholderNama}
                aria-describedby={errors.name ? 'daftar-nama-galat' : undefined}
                {...register('name')}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
              />
              {errors.name ? (
                <p id="daftar-nama-galat" className="mt-1 text-xs text-[var(--danger)]">
                  {errors.name.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="daftar-email"
                className="block text-sm font-medium text-[var(--text)]"
              >
                {TEKS_UI.auth.labelEmail}
              </label>
              <input
                id="daftar-email"
                type="email"
                autoComplete="email"
                placeholder={TEKS_UI.auth.placeholderEmail}
                aria-describedby={errors.email ? 'daftar-email-galat' : undefined}
                {...register('email')}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
              />
              {errors.email ? (
                <p id="daftar-email-galat" className="mt-1 text-xs text-[var(--danger)]">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="daftar-sandi"
                className="block text-sm font-medium text-[var(--text)]"
              >
                {TEKS_UI.auth.labelSandi}
              </label>
              <div className="relative mt-1.5">
                <input
                  id="daftar-sandi"
                  type={lihatSandi ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={TEKS_UI.auth.placeholderSandiDaftar}
                  aria-describedby={
                    errors.password ? 'daftar-sandi-galat' : 'daftar-sandi-petunjuk'
                  }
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
              <p id="daftar-sandi-petunjuk" className="mt-1 text-xs text-[var(--text-muted)]">
                {TEKS_UI.auth.petunjukSandi}
              </p>
              {errors.password ? (
                <p id="daftar-sandi-galat" className="mt-1 text-xs text-[var(--danger)]">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={daftarMutation.isPending}
              className="mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
            >
              <span>{TEKS_UI.auth.tombolDaftar}</span>
              <ArrowRight size={16} />
            </button>
          </form>

          <p className="mt-5 border-t border-[var(--border)] pt-4 text-center text-sm text-[var(--text-muted)]">
            {TEKS_UI.auth.sudahPunyaAkun}{' '}
            <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
              {TEKS_UI.auth.tautanMasuk}
            </Link>
          </p>
        </div>

        <div />
      </main>

      {/* Panel kanan berganti kontras saat tema Light/Dark ditukar */}
      <aside className="hidden flex-col justify-between bg-[var(--auth-contrast-bg)] p-10 text-[var(--auth-contrast-ink)] lg:flex">
        <Link
          to="/"
          className="font-display text-2xl font-semibold text-[var(--auth-contrast-ink)]"
        >
          <MerekNotula />
        </Link>

        <div className="my-auto max-w-lg">
          <p className="font-display text-4xl leading-snug font-medium">
            “{TEKS_UI.auth.kutipanDaftar}”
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
                <p className="mt-3 text-xs font-medium leading-snug">{TEKS_UI.auth.langkah1}</p>
              </div>
              <div className="rounded-lg border border-[var(--auth-contrast-ink)]/15 p-3">
                <div className="flex items-center justify-between text-[var(--auth-contrast-ink)]/70">
                  <span className="font-mono-notula text-xs">02</span>
                  <Checks size={15} />
                </div>
                <p className="mt-3 text-xs font-medium leading-snug">{TEKS_UI.auth.langkah2}</p>
              </div>
              <div className="rounded-lg border border-[var(--auth-contrast-ink)]/15 p-3">
                <div className="flex items-center justify-between text-[var(--auth-contrast-ink)]/70">
                  <span className="font-mono-notula text-xs">03</span>
                  <Kanban size={15} />
                </div>
                <p className="mt-3 text-xs font-medium leading-snug">{TEKS_UI.auth.langkah3}</p>
              </div>
            </div>
          </div>
        </div>

        <span className="text-xs text-[var(--auth-contrast-ink)]/65">
          {TEKS_UI.auth.edisiFooter}
        </span>
      </aside>
    </div>
  );
}
