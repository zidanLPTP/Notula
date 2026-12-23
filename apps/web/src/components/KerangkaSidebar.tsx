import { useEffect, useState, type ReactNode } from 'react';
import {
  CalendarBlank,
  ChatCircleText,
  CheckSquareOffset,
  FileTextIcon,
  FolderSimple,
  Gear,
  House,
  Kanban,
  ListBullets,
  MagnifyingGlass,
  PlusCircle,
  ShareNetwork,
  SignOut,
  Sliders,
  Users,
} from '@phosphor-icons/react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { ProyekDto } from '@notula/shared';
import { useDaftarItem } from '../hooks/useItem.js';
import { useKeluar } from '../hooks/useSesi.js';
import { TEKS_UI } from '../strings/id.js';
import { MerekNotula } from './MerekNotula.js';
import { ModalBagikan } from './ModalBagikan.js';
import { PaletPerintah } from './PaletPerintah.js';
import { PenandaProyek } from './PenandaProyek.js';
import { TombolTema } from './TombolTema.js';

export function KerangkaSidebar({
  daftarProyek,
  proyekAktif,
  onBuatProyek,
  children,
}: {
  daftarProyek: ProyekDto[];
  proyekAktif?: ProyekDto | null;
  onBuatProyek?: () => void;
  children: ReactNode;
}) {
  const lokasi = useLocation();
  const navigasi = useNavigate();
  const keluarMutation = useKeluar();
  const [paletBuka, setPaletBuka] = useState(false);
  const [bagikanBuka, setBagikanBuka] = useState(false);
  const { data: drafProyek = [] } = useDaftarItem({
    project_id: proyekAktif?.id,
    review_state: 'draft',
  });
  const jumlahDraf = proyekAktif ? drafProyek.length : 0;

  useEffect(() => {
    const tanganiShortcut = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletBuka((v) => !v);
      }
    };
    window.addEventListener('keydown', tanganiShortcut);
    return () => window.removeEventListener('keydown', tanganiShortcut);
  }, []);

  const tanganiKeluar = async () => {
    await keluarMutation.mutateAsync();
    void navigasi('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--text)] md:flex-row">
      <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[var(--border)] bg-[var(--surface-2)] p-4 md:w-64 md:border-r md:border-b-0">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4">
            <Link to="/dashboard" className="font-display text-xl font-semibold text-[var(--text)]">
              <MerekNotula />
            </Link>
            <TombolTema />
          </div>

          <button
            type="button"
            onClick={() => setPaletBuka(true)}
            className="mb-3 flex min-h-[34px] w-full items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <span className="flex items-center gap-1.5">
              <MagnifyingGlass size={14} />
              <span>Cari cepat</span>
            </span>
            <kbd className="font-mono-notula rounded border border-[var(--border)] px-1 text-[10px]">
              Ctrl K
            </kbd>
          </button>

          {proyekAktif ? (
            <div className="space-y-2 border-t border-[var(--border)] pt-3">
              <Link
                to="/dashboard"
                className="inline-flex min-h-[36px] items-center rounded-lg px-2 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.kembaliSemua}
              </Link>

              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <PenandaProyek warna={proyekAktif.color} />
                    <span className="truncate text-sm font-semibold text-[var(--text)]">
                      {proyekAktif.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBagikanBuka(true)}
                    aria-label={TEKS_UI.berbagi.tombolBagikan}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                  >
                    <ShareNetwork size={12} />
                    <span>{TEKS_UI.berbagi.tombolBagikan}</span>
                  </button>
                </div>
                {daftarProyek.length > 1 ? (
                  <label className="mt-2 block">
                    <span className="sr-only">Pindah proyek</span>
                    <select
                      value={proyekAktif.id}
                      onChange={(e) => navigasi(`/projects/${e.target.value}`)}
                      className="w-full rounded border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--text)]"
                    >
                      {daftarProyek.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>

              <nav aria-label="Menu proyek" className="space-y-1 pt-1">
                <Link
                  to={`/projects/${proyekAktif.id}`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <FolderSimple size={17} />
                  <span>{TEKS_UI.ruangProyek.menuRingkasan}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/review`}
                  className={`flex min-h-[38px] items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname.startsWith(`/projects/${proyekAktif.id}/review`)
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CheckSquareOffset size={17} />
                    <span>{TEKS_UI.ruangProyek.menuMejaKoreksi}</span>
                  </span>
                  {jumlahDraf > 0 ? (
                    <span className="font-mono-notula rounded-full border border-[var(--warning)] bg-[var(--warning-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                      {jumlahDraf}
                    </span>
                  ) : null}
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/board`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/board`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <Kanban size={17} />
                  <span>{TEKS_UI.ruangProyek.menuPapanTugas}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/list`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/list`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <ListBullets size={17} />
                  <span>{TEKS_UI.ruangProyek.menuDaftar}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/calendar`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/calendar`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <CalendarBlank size={17} />
                  <span>{TEKS_UI.ruangProyek.menuKalender}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/documents`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname.startsWith(`/projects/${proyekAktif.id}/documents`)
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <FileTextIcon size={17} />
                  <span>{TEKS_UI.ruangProyek.menuDokumen}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/ask`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/ask`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <ChatCircleText size={17} />
                  <span>{TEKS_UI.ruangProyek.menuTanyaProyek}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/sources/new`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/sources/new`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <PlusCircle size={17} />
                  <span>{TEKS_UI.ruangProyek.tambahSumber.replace('+ ', '')}</span>
                </Link>
                <Link
                  to={`/projects/${proyekAktif.id}/settings`}
                  className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                    lokasi.pathname === `/projects/${proyekAktif.id}/settings`
                      ? 'bg-[var(--surface-active)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                  }`}
                >
                  <Sliders size={17} />
                  <span>{TEKS_UI.ruangProyek.menuPengaturanProyek}</span>
                </Link>
              </nav>
            </div>
          ) : (
            <nav aria-label="Menu utama" className="space-y-1 border-t border-[var(--border)] pt-3">
              <Link
                to="/dashboard"
                className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                  lokasi.pathname === '/dashboard'
                    ? 'bg-[var(--surface-active)] text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                }`}
              >
                <House size={17} />
                <span>{TEKS_UI.beranda.menuBeranda}</span>
              </Link>
              <Link
                to="/calendar"
                className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium ${
                  lokasi.pathname === '/calendar'
                    ? 'bg-[var(--surface-active)] text-[var(--text)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                }`}
              >
                <CalendarBlank size={17} />
                <span>{TEKS_UI.kalender.judulUniversal}</span>
              </Link>

              <div className="pt-3">
                <div className="flex items-center justify-between px-3 pb-1">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {TEKS_UI.beranda.daftarProyekJudul}
                  </span>
                  {onBuatProyek ? (
                    <button
                      type="button"
                      onClick={onBuatProyek}
                      className="text-xs font-medium text-[var(--info)] hover:underline"
                    >
                      {TEKS_UI.beranda.menuProyekBaru}
                    </button>
                  ) : null}
                </div>
                <div className="space-y-1">
                  {daftarProyek.map((proyek) => (
                    <Link
                      key={proyek.id}
                      to={`/projects/${proyek.id}`}
                      className="flex min-h-[36px] items-center gap-2 rounded-lg px-3 text-sm text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    >
                      <PenandaProyek warna={proyek.color} />
                      <span className="truncate">{proyek.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </nav>
          )}
        </div>

        <div className="mt-4 space-y-1 border-t border-[var(--border)] pt-3">
          {proyekAktif ? (
            <Link
              to={`/projects/${proyekAktif.id}/members`}
              aria-current={
                lokasi.pathname === `/projects/${proyekAktif.id}/members` ? 'page' : undefined
              }
              className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                lokasi.pathname === `/projects/${proyekAktif.id}/members`
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
              }`}
            >
              <Users size={17} />
              <span>{TEKS_UI.beranda.menuOrang}</span>
            </Link>
          ) : (
            <Link
              to="/settings/general"
              aria-current={lokasi.pathname.startsWith('/settings') ? 'page' : undefined}
              className={`flex min-h-[38px] items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${
                lokasi.pathname.startsWith('/settings')
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
              }`}
            >
              <Gear size={17} />
              <span>{TEKS_UI.beranda.menuPengaturan}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => void tanganiKeluar()}
            disabled={keluarMutation.isPending}
            className="flex min-h-[38px] w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]"
          >
            <SignOut size={17} />
            <span>{TEKS_UI.beranda.tombolKeluar}</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8">
        <div key={lokasi.pathname} className="notula-konten-masuk">
          {children}
        </div>
      </main>

      <PaletPerintah
        terbuka={paletBuka}
        onTutup={() => setPaletBuka(false)}
        daftarProyek={daftarProyek}
        onBuatProyek={onBuatProyek}
      />

      {proyekAktif ? (
        <ModalBagikan
          terbuka={bagikanBuka}
          onTutup={() => setBagikanBuka(false)}
          targetType="project"
          targetId={proyekAktif.id}
          judulTarget={proyekAktif.name}
        />
      ) : null}
    </div>
  );
}
