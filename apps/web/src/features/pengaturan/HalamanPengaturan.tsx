import { useEffect, useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router-dom';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { useKirimUlangVerifikasi, useSesi, useSuntingProfil, useUbahSandi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPengaturan() {
  const { data: profil } = useSesi();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const suntingProfil = useSuntingProfil();
  const kirimUlangMutation = useKirimUlangVerifikasi();
  const ubahSandiMutation = useUbahSandi();

  const [nama, setNama] = useState<string | null>(null);
  const [zona, setZona] = useState<string | null>(null);
  const [statusSimpan, setStatusSimpan] = useState('');
  const [pesanVerifikasi, setPesanVerifikasi] = useState('');
  const [cooldownDetik, setCooldownDetik] = useState(0);

  const [sandiLama, setSandiLama] = useState('');
  const [sandiBaru, setSandiBaru] = useState('');
  const [konfirmasiSandiBaru, setKonfirmasiSandiBaru] = useState('');
  const [cabutSesiLain, setCabutSesiLain] = useState(true);
  const [galatUbahSandi, setGalatUbahSandi] = useState('');
  const [statusUbahSandi, setStatusUbahSandi] = useState('');

  useEffect(() => {
    if (cooldownDetik <= 0) return;
    const timer = window.setTimeout(() => setCooldownDetik((d) => Math.max(0, d - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldownDetik]);

  const namaTampil = nama ?? profil?.user.name ?? '';
  const zonaTampil = zona ?? profil?.user.tz ?? 'Asia/Jakarta';
  const emailTerverifikasi = Boolean(profil?.user.emailVerified);

  const tanganiKirimUlangVerifikasi = async () => {
    const email = profil?.user.email;
    if (!email || cooldownDetik > 0) return;
    await kirimUlangMutation.mutateAsync({ email });
    setPesanVerifikasi(TEKS_UI.auth.kirimUlangSukses);
    setCooldownDetik(60);
  };

  const tanganiSimpanProfil = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    await suntingProfil.mutateAsync({
      name: namaTampil,
      tz: zonaTampil,
    });
    setStatusSimpan(TEKS_UI.pengaturan.profilTersimpan);
  };

  const tanganiUbahSandi = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setGalatUbahSandi('');
    setStatusUbahSandi('');

    if (sandiBaru.length < 8) {
      setGalatUbahSandi(TEKS_UI.pengaturan.ubahSandiMinPanjang);
      return;
    }
    if (sandiBaru !== konfirmasiSandiBaru) {
      setGalatUbahSandi(TEKS_UI.pengaturan.ubahSandiKonfirmasiBeda);
      return;
    }
    if (sandiBaru === sandiLama) {
      setGalatUbahSandi(TEKS_UI.pengaturan.ubahSandiSamaDenganLama);
      return;
    }

    try {
      const hasil = await ubahSandiMutation.mutateAsync({
        current_password: sandiLama,
        new_password: sandiBaru,
        revoke_other_sessions: cabutSesiLain,
      });
      setSandiLama('');
      setSandiBaru('');
      setKonfirmasiSandiBaru('');
      setStatusUbahSandi(hasil.message || TEKS_UI.pengaturan.ubahSandiSukses);
    } catch (err) {
      setGalatUbahSandi(
        err instanceof GalatApi ? err.message : 'Gagal memperbarui kata sandi. Silakan coba lagi.',
      );
    }
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <h1 className="text-2xl font-semibold text-[var(--text)]">{TEKS_UI.pengaturan.judul}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.pengaturan.subjudul}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/settings/general"
              className="rounded-lg bg-[var(--surface-active)] px-3 py-2 text-sm font-medium text-[var(--text)] transition-colors"
            >
              {TEKS_UI.pengaturan.tabUmum}
            </Link>
            <Link
              to="/settings/processing"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {TEKS_UI.pemeriksaan.tabPemeriksaan}
            </Link>
            <Link
              to="/settings/usage"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {TEKS_UI.pemeriksaan.tabKuota}
            </Link>
            <Link
              to="/settings/privacy"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {TEKS_UI.privasiAkun.tabPrivasi}
            </Link>
          </div>
        </header>

        <div className="space-y-6">
          <form
            onSubmit={(e) => void tanganiSimpanProfil(e)}
            className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            {statusSimpan ? (
              <p
                role="status"
                className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]"
              >
                {statusSimpan}
              </p>
            ) : null}

            <div>
              <label htmlFor="profil-nama" className="block text-sm font-medium">
                {TEKS_UI.auth.labelNama}
              </label>
              <input
                id="profil-nama"
                type="text"
                value={namaTampil}
                onChange={(e) => setNama(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="profil-tz" className="block text-sm font-medium">
                {TEKS_UI.pengaturan.labelZonaWaktu}
              </label>
              <select
                id="profil-tz"
                value={zonaTampil}
                onChange={(e) => setZona(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm"
              >
                <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              </select>
            </div>

            <div>
              <span className="block text-sm font-medium">{TEKS_UI.auth.labelStatusEmail}</span>
              <div className="mt-1.5 flex flex-wrap items-center gap-3">
                <span className="text-sm text-[var(--text-muted)]">{profil?.user.email ?? ''}</span>
                <span
                  className={
                    emailTerverifikasi
                      ? 'rounded-full bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--success)]'
                      : 'rounded-full bg-[var(--warning-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--warning)]'
                  }
                >
                  {emailTerverifikasi
                    ? TEKS_UI.auth.emailTerverifikasi
                    : TEKS_UI.auth.emailBelumTerverifikasi}
                </span>
                {!emailTerverifikasi && profil?.user.email ? (
                  <button
                    type="button"
                    disabled={cooldownDetik > 0 || kirimUlangMutation.isPending}
                    onClick={() => void tanganiKirimUlangVerifikasi()}
                    className="text-xs font-medium text-[var(--info)] hover:underline disabled:no-underline disabled:opacity-60"
                  >
                    {cooldownDetik > 0
                      ? TEKS_UI.auth.kirimUlangCooldown.replace('{detik}', String(cooldownDetik))
                      : TEKS_UI.auth.kirimUlangVerifikasi}
                  </button>
                ) : null}
              </div>
              {pesanVerifikasi ? (
                <p role="status" className="mt-2 text-xs text-[var(--success)]">
                  {pesanVerifikasi}
                </p>
              ) : null}
            </div>

            <button
              type="submit"
              disabled={suntingProfil.isPending}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.pengaturan.tombolSimpanProfil}
            </button>
          </form>

          <form
            onSubmit={(e) => void tanganiUbahSandi(e)}
            className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                {TEKS_UI.pengaturan.ubahSandiJudul}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">
                {TEKS_UI.pengaturan.ubahSandiSubjudul}
              </p>
            </div>

            {galatUbahSandi ? (
              <p
                role="alert"
                className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
              >
                {galatUbahSandi}
              </p>
            ) : null}

            {statusUbahSandi ? (
              <output className="block rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]">
                {statusUbahSandi}
              </output>
            ) : null}

            <div>
              <label htmlFor="sandi-lama" className="block text-sm font-medium">
                {TEKS_UI.pengaturan.labelSandiLama}
              </label>
              <input
                id="sandi-lama"
                type="password"
                autoComplete="current-password"
                required
                value={sandiLama}
                onChange={(e) => setSandiLama(e.target.value)}
                placeholder={TEKS_UI.pengaturan.placeholderSandiLama}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sandi-baru" className="block text-sm font-medium">
                  {TEKS_UI.pengaturan.labelSandiBaru}
                </label>
                <input
                  id="sandi-baru"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={sandiBaru}
                  onChange={(e) => setSandiBaru(e.target.value)}
                  placeholder={TEKS_UI.pengaturan.placeholderSandiBaru}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="konfirmasi-sandi-baru" className="block text-sm font-medium">
                  {TEKS_UI.pengaturan.labelKonfirmasiSandiBaru}
                </label>
                <input
                  id="konfirmasi-sandi-baru"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={konfirmasiSandiBaru}
                  onChange={(e) => setKonfirmasiSandiBaru(e.target.value)}
                  placeholder={TEKS_UI.pengaturan.placeholderKonfirmasiSandiBaru}
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-[var(--text)]">
              <input
                type="checkbox"
                checked={cabutSesiLain}
                onChange={(e) => setCabutSesiLain(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-[var(--border)]"
              />
              <span>{TEKS_UI.pengaturan.labelCabutSesiLain}</span>
            </label>

            <button
              type="submit"
              disabled={ubahSandiMutation.isPending}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
            >
              {ubahSandiMutation.isPending
                ? TEKS_UI.pengaturan.ubahSandiSedangMenyimpan
                : TEKS_UI.pengaturan.tombolUbahSandi}
            </button>
          </form>
        </div>
      </div>
    </KerangkaSidebar>
  );
}
