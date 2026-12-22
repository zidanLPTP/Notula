import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle, Eye, EyeSlash, WarningCircle } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { useResetSandi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanResetSandi() {
  const navigasi = useNavigate();
  const resetMutation = useResetSandi();
  const [token] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('token')?.trim() ?? '';
  });
  const [sandiBaru, setSandiBaru] = useState('');
  const [konfirmasi, setKonfirmasi] = useState('');
  const [lihatSandi, setLihatSandi] = useState(false);
  const [galatLokal, setGalatLokal] = useState('');
  const [sukses, setSukses] = useState(false);

  // Hapus token dari URL bar agar tidak tertinggal di riwayat peramban maupun header Referer.
  useEffect(() => {
    if (window.location.search.includes('token=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  const tanganiSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGalatLokal('');
    if (sandiBaru.length < 8) {
      setGalatLokal(TEKS_UI.auth.petunjukSandi);
      return;
    }
    if (sandiBaru !== konfirmasi) {
      setGalatLokal(TEKS_UI.auth.resetKonfirmasiBeda);
      return;
    }
    try {
      await resetMutation.mutateAsync({ token, password: sandiBaru });
      setSukses(true);
      window.setTimeout(() => navigasi('/login', { replace: true }), 1800);
    } catch {
      // Galat ditampilkan lewat resetMutation.error.
    }
  };

  if (!token) {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
          <WarningCircle size={24} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          {TEKS_UI.auth.resetJudul}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.resetTokenHilang}</p>
        <p className="mt-5 border-t border-[var(--border)] pt-4 text-sm">
          <Link to="/forgot-password" className="font-medium text-[var(--info)] hover:underline">
            {TEKS_UI.auth.resetMintaBaru}
          </Link>
        </p>
      </div>
    );
  }

  if (sukses) {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
          <CheckCircle size={24} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          {TEKS_UI.auth.resetSuksesJudul}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.resetSuksesIsi}</p>
        <p className="mt-5 border-t border-[var(--border)] pt-4 text-sm">
          <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
            {TEKS_UI.auth.tautanMasuk}
          </Link>
        </p>
      </div>
    );
  }

  const pesanGalat =
    galatLokal ||
    (resetMutation.error instanceof GalatApi
      ? resetMutation.error.message
      : resetMutation.error
        ? TEKS_UI.auth.resetGagal
        : null);

  return (
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
      <h1 className="font-display text-2xl font-semibold text-[var(--text)]">
        {TEKS_UI.auth.resetJudul}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.resetSubjudul}</p>

      <form onSubmit={(e) => void tanganiSubmit(e)} className="mt-6 space-y-4">
        {pesanGalat ? (
          <div
            role="alert"
            className="space-y-1.5 rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
          >
            <p>{pesanGalat}</p>
            {resetMutation.error ? (
              <Link to="/forgot-password" className="inline-block text-xs font-medium underline">
                {TEKS_UI.auth.resetMintaBaru}
              </Link>
            ) : null}
          </div>
        ) : null}

        <div>
          <label htmlFor="reset-sandi" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.auth.labelSandiBaru}
          </label>
          <div className="relative mt-1.5">
            <input
              id="reset-sandi"
              type={lihatSandi ? 'text' : 'password'}
              autoComplete="new-password"
              value={sandiBaru}
              onChange={(e) => setSandiBaru(e.target.value)}
              placeholder={TEKS_UI.auth.placeholderSandiDaftar}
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
        </div>

        <div>
          <label htmlFor="reset-konfirmasi" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.auth.labelKonfirmasiSandi}
          </label>
          <input
            id="reset-konfirmasi"
            type={lihatSandi ? 'text' : 'password'}
            autoComplete="new-password"
            value={konfirmasi}
            onChange={(e) => setKonfirmasi(e.target.value)}
            placeholder={TEKS_UI.auth.placeholderKonfirmasiSandi}
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
          />
        </div>

        <button
          type="submit"
          disabled={resetMutation.isPending}
          className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
        >
          {TEKS_UI.auth.resetTombol}
        </button>
      </form>
    </div>
  );
}
