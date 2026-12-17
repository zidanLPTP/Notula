import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { useSesi, useSuntingProfil } from '../../hooks/useSesi.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPengaturan() {
  const { data: profil } = useSesi();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const suntingProfil = useSuntingProfil();

  const [nama, setNama] = useState<string | null>(null);
  const [zona, setZona] = useState<string | null>(null);
  const [statusSimpan, setStatusSimpan] = useState('');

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
      </div>
    </KerangkaSidebar>
  );
}
