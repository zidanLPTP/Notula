import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { GridKalender } from '../../components/GridKalender.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { SidePeekItem } from '../../components/SidePeekItem.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { useDaftarItem } from '../../hooks/useItem.js';
import { useKalender } from '../../hooks/useKalenderDanCari.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import {
  useArsipkanProyek,
  useDaftarProyek,
  useDetailProyek,
  useSuntingProyek,
} from '../../hooks/useProyek.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanKalenderProyekPlaceholder() {
  const { id: projectId } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarOrang = [] } = useDaftarOrang();
  const { data: events = [], isLoading } = useKalender({ project_id: projectId });
  const { data: daftarItem = [] } = useDaftarItem({
    project_id: projectId,
    review_state: 'confirmed',
  });
  const [itemTerbukaId, setItemTerbukaId] = useState<string | null>(null);
  const [toast, setToast] = useState<DataToast | null>(null);

  const tampilkanToast = useCallback((pesan: string, aksiUrungkan?: () => void) => {
    setToast({ id: Date.now(), pesan, aksiUrungkan, labelAksi: TEKS_UI.koreksi.toastUrungkan });
  }, []);

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.kalender.judulProyek}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
              <Link
                to={`/projects/${projectId}/board`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuPapanTugas}
              </Link>
              <Link
                to={`/projects/${projectId}/list`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuDaftar}
              </Link>
              <span className="rounded-md bg-[var(--surface-active)] px-2.5 py-1 text-[var(--text)]">
                {TEKS_UI.ruangProyek.menuKalender}
              </span>
              <Link
                to={`/projects/${projectId}/review`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuMejaKoreksi}
              </Link>
            </div>
          </div>
        </header>

        {isLoading ? (
          <div className="h-96 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
        ) : (
          <GridKalender events={events} onKlikEvent={(id) => setItemTerbukaId(id)} />
        )}
      </div>

      {projectId ? (
        <SidePeekItem
          itemId={itemTerbukaId}
          projectId={projectId}
          daftarItemProyek={daftarItem}
          daftarOrang={daftarOrang}
          onTutup={() => setItemTerbukaId(null)}
          onNotifikasi={tampilkanToast}
        />
      ) : null}
      <ToastUndo toast={toast} onTutup={() => setToast(null)} />
    </KerangkaSidebar>
  );
}

export function HalamanPengaturanProyek() {
  const { id: projectId } = useParams();
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const suntingProyek = useSuntingProyek();
  const arsipkanProyek = useArsipkanProyek();

  const [nama, setNama] = useState('');
  const [fokus, setFokus] = useState('');
  const [tersimpan, setTersimpan] = useState(false);

  useEffect(() => {
    if (!proyek) return;
    setNama(proyek.name);
    setFokus(proyek.focus_summary);
  }, [proyek]);

  const tanganiSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    await suntingProyek.mutateAsync({
      id: projectId,
      data: { name: nama, focus_summary: fokus },
    });
    setTersimpan(true);
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="border-b border-[var(--border)] pb-4">
          <h1 className="text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.ruangProyek.pengaturanProyekJudul}
          </h1>
        </header>

        <form
          onSubmit={tanganiSimpan}
          className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
        >
          {tersimpan ? (
            <p className="rounded-lg border border-[var(--success)] bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]">
              {TEKS_UI.ruangProyek.pengaturanProyekTersimpan}
            </p>
          ) : null}

          <div>
            <label htmlFor="set-proj-nama" className="block text-sm font-medium text-[var(--text)]">
              {TEKS_UI.onboarding.labelNama}
            </label>
            <input
              id="set-proj-nama"
              type="text"
              value={nama}
              onChange={(e) => {
                setNama(e.target.value);
                setTersimpan(false);
              }}
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          <div>
            <label
              htmlFor="set-proj-fokus"
              className="block text-sm font-medium text-[var(--text)]"
            >
              {TEKS_UI.onboarding.labelFokus}
            </label>
            <textarea
              id="set-proj-fokus"
              rows={3}
              value={fokus}
              onChange={(e) => {
                setFokus(e.target.value);
                setTersimpan(false);
              }}
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={suntingProyek.isPending}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.ruangProyek.pengaturanProyekSimpan}
            </button>

            {proyek ? (
              <button
                type="button"
                onClick={async () => {
                  await arsipkanProyek.mutateAsync(proyek.id);
                  navigasi('/dashboard', { replace: true });
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              >
                {TEKS_UI.beranda.arsipkan}
              </button>
            ) : null}
          </div>
        </form>
      </div>
    </KerangkaSidebar>
  );
}
