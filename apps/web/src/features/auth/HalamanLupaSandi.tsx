import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle } from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { skemaLupaSandi, type MasukanLupaSandi } from '@notula/shared';
import { useLupaSandi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanLupaSandi() {
  const lupaMutation = useLupaSandi();
  const [terkirim, setTerkirim] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MasukanLupaSandi>({
    resolver: zodResolver(skemaLupaSandi) as never,
    defaultValues: { email: '' },
  });

  const tanganiKirim = async (data: MasukanLupaSandi) => {
    try {
      await lupaMutation.mutateAsync(data);
      setTerkirim(true);
    } catch {
      // Galat ditampilkan di bawah.
    }
  };

  if (terkirim) {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
          <CheckCircle size={24} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          {TEKS_UI.auth.lupaSuksesJudul}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.lupaSuksesIsi}</p>
        <p className="mt-5 border-t border-[var(--border)] pt-4 text-sm">
          <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
            {TEKS_UI.auth.kembaliKeMasuk}
          </Link>
        </p>
      </div>
    );
  }

  const pesanGalat =
    lupaMutation.error instanceof GalatApi
      ? lupaMutation.error.message
      : lupaMutation.error
        ? 'Gagal memproses permintaan. Silakan coba lagi.'
        : null;

  return (
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
      <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
        {TEKS_UI.auth.lupaJudul}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.lupaSubjudul}</p>

      <form onSubmit={handleSubmit(tanganiKirim)} className="mt-6 space-y-4">
        {pesanGalat ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
          >
            {pesanGalat}
          </div>
        ) : null}

        <div>
          <label htmlFor="lupa-email" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.auth.labelEmail}
          </label>
          <input
            id="lupa-email"
            type="email"
            autoComplete="email"
            placeholder={TEKS_UI.auth.placeholderEmail}
            aria-describedby={errors.email ? 'lupa-email-galat' : undefined}
            {...register('email')}
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
          />
          {errors.email ? (
            <p id="lupa-email-galat" className="mt-1 text-xs text-[var(--danger)]">
              {errors.email.message}
            </p>
          ) : null}
        </div>

        <button
          type="submit"
          disabled={lupaMutation.isPending}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
        >
          {TEKS_UI.auth.lupaTombol}
        </button>
      </form>

      <p className="mt-5 border-t border-[var(--border)] pt-4 text-center text-sm text-[var(--text-muted)]">
        <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
          {TEKS_UI.auth.kembaliKeMasuk}
        </Link>
      </p>
    </div>
  );
}
