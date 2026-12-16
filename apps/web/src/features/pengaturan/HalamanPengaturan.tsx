import { useState, type FormEvent } from 'react';
import { Trash } from '@phosphor-icons/react';
import { Link, useLocation } from 'react-router-dom';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useDaftarOrang, useHapusOrang, useTambahOrang } from '../../hooks/useOrang.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { useSesi, useSuntingProfil } from '../../hooks/useSesi.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPengaturan() {
  const lokasi = useLocation();
  const isTabOrang = lokasi.pathname === '/settings/people';
  const { data: profil } = useSesi();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: daftarOrang = [] } = useDaftarOrang(isTabOrang);

  const suntingProfil = useSuntingProfil();
  const tambahOrang = useTambahOrang();
  const hapusOrang = useHapusOrang();

  const [nama, setNama] = useState<string | null>(null);
  const [zona, setZona] = useState<string | null>(null);
  const [statusSimpan, setStatusSimpan] = useState('');

  const [namaOrang, setNamaOrang] = useState('');
  const [aliasOrang, setAliasOrang] = useState('');

  const namaTampil = nama ?? profil?.user.name ?? '';
  const zonaTampil = zona ?? profil?.user.tz ?? 'Asia/Jakarta';

  const tanganiSimpanProfil = async (e: FormEvent) => {
    e.preventDefault();
    await suntingProfil.mutateAsync({
      name: namaTampil,
      tz: zonaTampil,
    });
    setStatusSimpan(TEKS_UI.pengaturan.profilTersimpan);
  };

  const tanganiTambahOrang = async (e: FormEvent) => {
    e.preventDefault();
    if (!namaOrang.trim()) return;
    const aliases = aliasOrang
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await tambahOrang.mutateAsync({ display_name: namaOrang.trim(), aliases });
    setNamaOrang('');
    setAliasOrang('');
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <h1 className="text-2xl font-semibold text-[var(--text)]">{TEKS_UI.pengaturan.judul}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.pengaturan.subjudul}</p>
          <div className="mt-4 flex gap-2">
            <Link
              to="/settings/general"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                !isTabOrang
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {TEKS_UI.pengaturan.tabUmum}
            </Link>
            <Link
              to="/settings/people"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                isTabOrang
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {TEKS_UI.pengaturan.tabOrang}
            </Link>
            <Link
              to="/settings/processing"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.pemeriksaan.tabPemeriksaan}
            </Link>
            <Link
              to="/settings/usage"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.pemeriksaan.tabKuota}
            </Link>
            <Link
              to="/settings/privacy"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.privasiAkun.tabPrivasi}
            </Link>
          </div>
        </header>

        {!isTabOrang ? (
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

              <button
                type="submit"
                disabled={suntingProfil.isPending}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                {TEKS_UI.pengaturan.tombolSimpanProfil}
              </button>
            </form>

            <section className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <span className="text-sm font-medium">{TEKS_UI.pengaturan.labelTemaAktif}</span>
              <TombolTema />
            </section>
          </div>
        ) : (
          <div className="space-y-6">
            <form
              onSubmit={(e) => void tanganiTambahOrang(e)}
              className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 sm:grid-cols-3 sm:items-end"
            >
              <div>
                <label htmlFor="orang-nama" className="block text-sm font-medium">
                  {TEKS_UI.pengaturan.labelNamaOrang}
                </label>
                <input
                  id="orang-nama"
                  type="text"
                  value={namaOrang}
                  onChange={(e) => setNamaOrang(e.target.value)}
                  placeholder="Dina"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="orang-alias" className="block text-sm font-medium">
                  {TEKS_UI.pengaturan.labelAliasOrang}
                </label>
                <input
                  id="orang-alias"
                  type="text"
                  value={aliasOrang}
                  onChange={(e) => setAliasOrang(e.target.value)}
                  placeholder="din, @dina"
                  className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={tambahOrang.isPending}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
              >
                {TEKS_UI.pengaturan.tombolTambahOrang}
              </button>
            </form>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
              <h2 className="text-base font-semibold">{TEKS_UI.pengaturan.judulOrang}</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {TEKS_UI.pengaturan.subjudulOrang}
              </p>

              {daftarOrang.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--text-muted)]">
                  {TEKS_UI.pengaturan.orangKosong}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--border)]">
                  {daftarOrang.map((orang) => (
                    <li key={orang.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="text-sm font-medium">{orang.display_name}</p>
                        {orang.aliases.length > 0 ? (
                          <p className="text-xs text-[var(--text-muted)]">
                            {orang.aliases.join(', ')}
                          </p>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        onClick={() => void hapusOrang.mutateAsync(orang.id)}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash size={14} />
                        <span>{TEKS_UI.pengaturan.tombolHapusOrang}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </KerangkaSidebar>
  );
}
