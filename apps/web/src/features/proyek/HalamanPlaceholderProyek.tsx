import { useEffect, useState } from 'react';
import { CalendarBlank } from '@phosphor-icons/react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useDaftarItem } from '../../hooks/useItem.js';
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
  const { data: daftarItem = [] } = useDaftarItem({
    project_id: projectId,
    review_state: 'confirmed',
  });

  const itemBertenggat = daftarItem.filter((i) => Boolean(i.due_at));

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-[var(--border)] pb-4">
          <h1 className="text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.ruangProyek.kalenderSegeraJudul}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            {TEKS_UI.ruangProyek.kalenderSegeraIsi}
          </p>
          <div className="mt-3 flex gap-2 text-xs font-medium">
            <Link
              to={`/projects/${projectId}/board`}
              className="rounded-md bg-[var(--surface-2)] px-3 py-1.5 text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.ruangProyek.menuPapanTugas}
            </Link>
            <Link
              to={`/projects/${projectId}/list`}
              className="rounded-md bg-[var(--surface-2)] px-3 py-1.5 text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.ruangProyek.menuDaftar}
            </Link>
          </div>
        </header>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
            <CalendarBlank size={18} />
            <span>Agenda bertenggat dalam proyek ini ({itemBertenggat.length})</span>
          </div>
          {itemBertenggat.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--text-muted)]">
              Belum ada item terkonfirmasi yang memiliki tanggal tenggat.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--border)] text-sm">
              {itemBertenggat.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>
                    <strong className="font-mono-notula mr-2 text-xs text-[var(--text-muted)]">
                      {i.display_code}
                    </strong>
                    {i.title}
                  </span>
                  <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                    {i.due_at?.slice(0, 10)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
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
