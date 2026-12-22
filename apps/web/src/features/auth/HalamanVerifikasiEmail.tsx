import { useEffect, useRef, useState } from 'react';
import { CheckCircle, WarningCircle } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { useKirimUlangVerifikasi, useSesi, useVerifikasiEmail } from '../../hooks/useSesi.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanVerifikasiEmail() {
  const { data: profil } = useSesi();
  const verifikasiMutation = useVerifikasiEmail();
  const kirimUlangMutation = useKirimUlangVerifikasi();
  const [token] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('token')?.trim() ?? '';
  });
  const [status, setStatus] = useState<'memproses' | 'sukses' | 'gagal'>(
    token ? 'memproses' : 'gagal',
  );
  const [emailUlang, setEmailUlang] = useState('');
  const [pesanUlang, setPesanUlang] = useState('');
  const [cooldownDetik, setCooldownDetik] = useState(0);
  const sudahDipanggil = useRef(false);

  useEffect(() => {
    if (window.location.search.includes('token=')) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (cooldownDetik <= 0) return;
    const timer = window.setTimeout(() => setCooldownDetik((d) => Math.max(0, d - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownDetik]);

  useEffect(() => {
    if (!token || sudahDipanggil.current) return;
    sudahDipanggil.current = true;
    verifikasiMutation
      .mutateAsync({ token })
      .then(() => setStatus('sukses'))
      .catch(() => setStatus('gagal'));
  }, [token, verifikasiMutation]);

  const tanganiKirimUlang = async () => {
    const email = (emailUlang || profil?.user.email || '').trim();
    if (!email || cooldownDetik > 0) return;
    try {
      await kirimUlangMutation.mutateAsync({ email });
      setPesanUlang(TEKS_UI.auth.kirimUlangSukses);
      setCooldownDetik(60);
    } catch {
      // Biarkan pengguna mencoba ulang.
    }
  };

  if (status === 'memproses') {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <p className="text-sm text-[var(--text-muted)]">{TEKS_UI.auth.verifikasiMemproses}</p>
      </div>
    );
  }

  if (status === 'sukses') {
    return (
      <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-soft)] text-[var(--success)]">
          <CheckCircle size={24} />
        </div>
        <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
          {TEKS_UI.auth.verifikasiSuksesJudul}
        </h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.verifikasiSuksesIsi}</p>
        <div className="mt-6">
          <Link
            to={profil ? '/dashboard' : '/login'}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
          >
            {profil ? TEKS_UI.auth.verifikasiBukaDashboard : TEKS_UI.auth.tautanMasuk}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
        <WarningCircle size={24} />
      </div>
      <h1 className="mt-4 font-display text-2xl font-semibold text-[var(--text)]">
        {TEKS_UI.auth.verifikasiGagalJudul}
      </h1>
      <p className="mt-2 text-sm text-[var(--text-muted)]">{TEKS_UI.auth.verifikasiGagalIsi}</p>

      <div className="mt-5 space-y-3 text-left">
        <input
          type="email"
          value={emailUlang || profil?.user.email || ''}
          onChange={(e) => setEmailUlang(e.target.value)}
          placeholder={TEKS_UI.auth.placeholderEmail}
          aria-label={TEKS_UI.auth.labelEmail}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
        />
        <button
          type="button"
          disabled={cooldownDetik > 0 || kirimUlangMutation.isPending}
          onClick={() => void tanganiKirimUlang()}
          className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-60"
        >
          {cooldownDetik > 0
            ? TEKS_UI.auth.kirimUlangCooldown.replace('{detik}', String(cooldownDetik))
            : TEKS_UI.auth.kirimUlangVerifikasi}
        </button>
        {pesanUlang ? (
          <p
            role="status"
            className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-xs text-[var(--success)]"
          >
            {pesanUlang}
          </p>
        ) : null}
      </div>

      <p className="mt-5 border-t border-[var(--border)] pt-4 text-sm">
        <Link to="/login" className="font-medium text-[var(--info)] hover:underline">
          {TEKS_UI.auth.kembaliKeMasuk}
        </Link>
      </p>
    </div>
  );
}
