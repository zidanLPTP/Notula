import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, EnvelopeSimple, Eye, EyeSlash } from '@phosphor-icons/react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { skemaDaftar, type MasukanDaftar } from '@notula/shared';
import { useDaftar, useKirimUlangVerifikasi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanDaftar() {
  const navigasi = useNavigate();
  const daftarMutation = useDaftar();
  const kirimUlangMutation = useKirimUlangVerifikasi();
  const [lihatSandi, setLihatSandi] = useState(false);
  const [emailMenunggu, setEmailMenunggu] = useState<string | null>(null);
  const [cooldownDetik, setCooldownDetik] = useState(0);
  const [pesanKirimUlang, setPesanKirimUlang] = useState('');

  useEffect(() => {
    if (cooldownDetik <= 0) return;
    const timer = window.setTimeout(() => setCooldownDetik((d) => Math.max(0, d - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownDetik]);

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
      const hasil = await daftarMutation.mutateAsync(data);
      if (hasil.requiresVerification) {
        setEmailMenunggu(hasil.user.email);
        setCooldownDetik(60);
        return;
      }
      void navigasi('/dashboard', { replace: true });
    } catch {
      // Galat ditampilkan lewat daftarMutation.error.
    }
  };

  const tanganiKirimUlang = async () => {
    if (!emailMenunggu || cooldownDetik > 0) return;
    try {
      await kirimUlangMutation.mutateAsync({ email: emailMenunggu });
      setPesanKirimUlang(TEKS_UI.auth.kirimUlangSukses);
      setCooldownDetik(60);
    } catch {
      // Biarkan user mencoba ulang.
    }
  };

  if (emailMenunggu) {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] text-[var(--text)]">
          <EnvelopeSimple size={24} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          {TEKS_UI.auth.cekEmailJudul}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          {TEKS_UI.auth.cekEmailIsi.replace('{email}', emailMenunggu)}
        </p>

        {pesanKirimUlang ? (
          <p
            role="status"
            className="mt-4 rounded-lg bg-[var(--success-soft)] px-3 py-2 text-xs text-[var(--success)]"
          >
            {pesanKirimUlang}
          </p>
        ) : null}

        <button
          type="button"
          disabled={cooldownDetik > 0 || kirimUlangMutation.isPending}
          onClick={() => void tanganiKirimUlang()}
          className="mt-5 flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-60"
        >
          {cooldownDetik > 0
            ? TEKS_UI.auth.kirimUlangCooldown.replace('{detik}', String(cooldownDetik))
            : TEKS_UI.auth.kirimUlangVerifikasi}
        </button>

        <p className="mt-5 border-t border-[var(--border)] pt-4 text-sm text-[var(--text-muted)]">
          <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
            {TEKS_UI.auth.kembaliKeMasuk}
          </Link>
        </p>
      </div>
    );
  }

  const pesanGalat =
    daftarMutation.error instanceof GalatApi
      ? daftarMutation.error.message
      : daftarMutation.error
        ? 'Gagal membuat akun. Silakan coba lagi.'
        : null;

  return (
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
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
          <label htmlFor="daftar-email" className="block text-sm font-medium text-[var(--text)]">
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
          <label htmlFor="daftar-sandi" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.auth.labelSandi}
          </label>
          <div className="relative mt-1.5">
            <input
              id="daftar-sandi"
              type={lihatSandi ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder={TEKS_UI.auth.placeholderSandiDaftar}
              aria-describedby={errors.password ? 'daftar-sandi-galat' : 'daftar-sandi-petunjuk'}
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
  );
}
