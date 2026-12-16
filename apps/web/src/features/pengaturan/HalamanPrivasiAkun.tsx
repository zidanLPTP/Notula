import { useState } from 'react';
import { DownloadSimple, Trash } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { ModalAksesibel } from '../../components/ModalAksesibel.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { panggilApi, resetCacheCsrf } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPrivasiAkun() {
  const navigasi = useNavigate();
  const queryClient = useQueryClient();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const [modalHapus, setModalHapus] = useState(false);
  const [sedangHapus, setSedangHapus] = useState(false);

  const tanganiUnduh = () => {
    window.location.assign('/api/v1/account/export.json');
  };

  const tanganiHapusAkun = async () => {
    setSedangHapus(true);
    try {
      await panggilApi<void>('/api/v1/account', { method: 'DELETE' });
      resetCacheCsrf();
      queryClient.clear();
      navigasi('/', { replace: true });
    } finally {
      setSedangHapus(false);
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
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.pengaturan.tabUmum}
            </Link>
            <Link
              to="/settings/people"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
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
              className="rounded-lg bg-[var(--surface-active)] px-3 py-2 text-sm font-medium text-[var(--text)]"
            >
              {TEKS_UI.privasiAkun.tabPrivasi}
            </Link>
          </div>
        </header>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-base font-semibold text-[var(--text)]">
            {TEKS_UI.privasiAkun.judulEkspor}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.privasiAkun.isiEkspor}</p>
          <button
            type="button"
            onClick={tanganiUnduh}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
          >
            <DownloadSimple size={16} />
            <span>{TEKS_UI.privasiAkun.tombolEkspor}</span>
          </button>
        </section>

        <section className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] p-6">
          <h2 className="text-base font-semibold text-[var(--danger)]">
            {TEKS_UI.privasiAkun.judulHapus}
          </h2>
          <p className="mt-1 text-sm text-[var(--text)]">{TEKS_UI.privasiAkun.isiHapus}</p>
          <button
            type="button"
            onClick={() => setModalHapus(true)}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--danger)] px-4 text-sm font-medium text-[var(--action-contrast)]"
          >
            <Trash size={16} />
            <span>{TEKS_UI.privasiAkun.tombolHapus}</span>
          </button>
        </section>
      </div>

      <ModalAksesibel
        terbuka={modalHapus}
        onTutup={() => setModalHapus(false)}
        judul={TEKS_UI.privasiAkun.konfirmasiJudul}
      >
        <p className="text-sm text-[var(--text-muted)]">{TEKS_UI.privasiAkun.konfirmasiIsi}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setModalHapus(false)}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
          >
            {TEKS_UI.sumber.batal}
          </button>
          <button
            type="button"
            disabled={sedangHapus}
            onClick={() => void tanganiHapusAkun()}
            className="rounded-lg bg-[var(--danger)] px-4 py-2 text-sm font-medium text-[var(--action-contrast)]"
          >
            {TEKS_UI.privasiAkun.konfirmasiYa}
          </button>
        </div>
      </ModalAksesibel>
    </KerangkaSidebar>
  );
}
