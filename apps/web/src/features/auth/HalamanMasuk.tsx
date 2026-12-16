import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeSlash } from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { skemaMasuk, type MasukanMasuk } from '@notula/shared';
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
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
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
  );
}
