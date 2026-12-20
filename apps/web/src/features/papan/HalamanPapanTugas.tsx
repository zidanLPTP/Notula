import { useCallback, useEffect, useMemo, useState } from 'react';
import { MagnifyingGlass } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import { JENIS_ITEM, type ItemDto, type ItemKind, type WorkState } from '@notula/shared';
import { ResponStatus } from '../../components/ilustrasi/ResponStatus.js';
import { IkonJenisItem } from '../../components/ikon/IkonNotula.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  NILAI_FILTER_TANPA_PJ,
  PilFilterCepatItem,
  saringItemCepat,
  type StateFilterCepat,
} from '../../components/PilFilterCepatItem.js';
import { SidePeekItem } from '../../components/SidePeekItem.js';
import { SkeletonPapanTugas } from '../../components/SkeletonLayar.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { useDaftarItem, useSuntingItem } from '../../hooks/useItem.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { TEKS_UI } from '../../strings/id.js';

const KOLOM_PAPAN: Array<{ key: WorkState; label: string }> = [
  { key: 'todo', label: TEKS_UI.papan.kolomTodo },
  { key: 'doing', label: TEKS_UI.papan.kolomDoing },
  { key: 'done', label: TEKS_UI.papan.kolomDone },
];

export function HalamanPapanTugas() {
  const { id: projectId } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarOrang = [] } = useDaftarOrang(projectId);

  const [cariMentah, setCariMentah] = useState('');
  const [cariDebounced, setCariDebounced] = useState('');
  const [filterJenis, setFilterJenis] = useState<ItemKind | ''>('');
  const [filterPj, setFilterPj] = useState('');
  const [filterCepat, setFilterCepat] = useState<StateFilterCepat>({
    tanpaPj: false,
    terlambat: false,
    mingguIni: false,
  });

  const [itemTerbukaId, setItemTerbukaId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverKolom, setDragOverKolom] = useState<WorkState | null>(null);
  const [toast, setToast] = useState<DataToast | null>(null);

  useEffect(() => {
    setFilterPj('');
    setFilterCepat({ tanpaPj: false, terlambat: false, mingguIni: false });
  }, [projectId]);

  useEffect(() => {
    const t = setTimeout(() => setCariDebounced(cariMentah.trim()), 250);
    return () => clearTimeout(t);
  }, [cariMentah]);

  const { data: daftarItem = [], isLoading } = useDaftarItem({
    project_id: projectId,
    review_state: 'confirmed',
    ...(filterJenis ? { kind: filterJenis } : {}),
    ...(filterCepat.tanpaPj
      ? { assignee: 'unassigned' }
      : filterPj
        ? { assignee: filterPj }
        : {}),
    ...(cariDebounced ? { q: cariDebounced } : {}),
  });

  const tampilkanToast = useCallback((pesan: string, aksiUrungkan?: () => void) => {
    setToast({
      id: Date.now(),
      pesan,
      aksiUrungkan,
      labelAksi: TEKS_UI.koreksi.toastUrungkan,
    });
  }, []);

  const suntingItem = useSuntingItem({
    onGalatRollback: (msg) => setToast({ id: Date.now(), pesan: msg, jenis: 'galat' }),
  });

  const itemTersaring = useMemo(
    () => saringItemCepat(daftarItem, filterCepat),
    [daftarItem, filterCepat],
  );

  const pindahStatus = async (item: ItemDto, statusBaru: WorkState) => {
    if (item.work_state === statusBaru) return;
    await suntingItem.mutateAsync({
      id: item.id,
      data: { work_state: statusBaru },
    });
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.papan.judulPapan}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
              <span className="rounded-md bg-[var(--surface-active)] px-2.5 py-1 text-[var(--text)]">
                {TEKS_UI.ruangProyek.menuPapanTugas}
              </span>
              <Link
                to={`/projects/${projectId}/list`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuDaftar}
              </Link>
              <Link
                to={`/projects/${projectId}/calendar`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuKalender}
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <MagnifyingGlass
                size={15}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]"
              />
              <input
                type="search"
                value={cariMentah}
                onChange={(e) => setCariMentah(e.target.value)}
                placeholder={TEKS_UI.papan.cariPlaceholder}
                aria-label={TEKS_UI.papan.cariPlaceholder}
                className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] py-1.5 pr-3 pl-8 text-sm text-[var(--text)]"
              />
            </div>

            <select
              aria-label="Filter jenis item"
              value={filterJenis}
              onChange={(e) => setFilterJenis(e.target.value as ItemKind | '')}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--text)]"
            >
              <option value="">{TEKS_UI.papan.semuaJenis}</option>
              {JENIS_ITEM.map((j) => (
                <option key={j} value={j}>
                  {TEKS_UI.papan.jenisItem[j]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter penanggung jawab"
              value={filterCepat.tanpaPj ? NILAI_FILTER_TANPA_PJ : filterPj}
              onChange={(e) => {
                const nilai = e.target.value;
                if (nilai === NILAI_FILTER_TANPA_PJ) {
                  setFilterPj('');
                  setFilterCepat((prev) => ({ ...prev, tanpaPj: true }));
                } else {
                  setFilterPj(nilai);
                  setFilterCepat((prev) => ({ ...prev, tanpaPj: false }));
                }
              }}
              className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm text-[var(--text)]"
            >
              <option value="">{TEKS_UI.papan.semuaPj}</option>
              <option value={NILAI_FILTER_TANPA_PJ}>{TEKS_UI.papan.opsiTanpaPj}</option>
              {daftarOrang.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.display_name}
                </option>
              ))}
            </select>

            <PilFilterCepatItem filter={filterCepat} onUbah={setFilterCepat} />
          </div>
        </header>

        {isLoading ? (
          <SkeletonPapanTugas />
        ) : itemTersaring.length === 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <ResponStatus
              status="kosong_tugas"
              ukuran="ringkas"
              tampilkanKode={false}
              judul={TEKS_UI.papan.kosongPapanJudul}
              deskripsi={TEKS_UI.papan.kosongPapanIsi}
            >
              <Link
                to={`/projects/${projectId}/review`}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
              >
                {TEKS_UI.ruangProyek.menuMejaKoreksi}
              </Link>
            </ResponStatus>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {KOLOM_PAPAN.map((kolom) => {
              const isiKolom = itemTersaring.filter((i) => i.work_state === kolom.key);
              return (
                <section
                  key={kolom.key}
                  aria-label={kolom.label}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (draggedId && dragOverKolom !== kolom.key) {
                      setDragOverKolom(kolom.key);
                    }
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                      setDragOverKolom((prev) => (prev === kolom.key ? null : prev));
                    }
                  }}
                  onDrop={() => {
                    setDragOverKolom(null);
                    if (!draggedId) return;
                    const item = itemTersaring.find((x) => x.id === draggedId);
                    if (item) void pindahStatus(item, kolom.key);
                    setDraggedId(null);
                  }}
                  className={`flex min-h-[320px] flex-col gap-3 rounded-xl border p-3 transition-[background-color,border-color,box-shadow] duration-150 ${
                    dragOverKolom === kolom.key
                      ? 'border-[var(--border-strong)] bg-[var(--surface-hover)] ring-1 ring-[var(--border-strong)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)]'
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-sm font-semibold text-[var(--text)]">{kolom.label}</h2>
                    <span className="font-mono-notula rounded-full bg-[var(--surface)] px-2 py-0.5 text-xs text-[var(--text-muted)]">
                      {isiKolom.length}
                    </span>
                  </div>

                  {isiKolom.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                      {TEKS_UI.papan.kosongKolom}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {isiKolom.map((item) => {
                        const sekarangIso = new Date().toISOString();
                        const terlambat = Boolean(
                          item.due_at && item.due_at < sekarangIso && item.work_state !== 'done',
                        );
                        return (
                          <article
                            key={item.id}
                            draggable
                            onDragStart={() => setDraggedId(item.id)}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDragOverKolom(null);
                            }}
                            className={`rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xs transition-[transform,background-color,border-color,box-shadow,opacity] duration-150 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-sm ${
                              draggedId === item.id ? 'opacity-60' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono-notula font-semibold text-[var(--text-muted)]">
                                {item.display_code}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {terlambat ? (
                                  <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 font-medium text-[var(--danger)]">
                                    {TEKS_UI.papan.chipTerlambat}
                                  </span>
                                ) : null}
                                <span className="inline-flex items-center gap-1 rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[var(--text-muted)]">
                                  <IkonJenisItem jenis={item.kind} size={14} />
                                  <span>{TEKS_UI.papan.jenisItem[item.kind]}</span>
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setItemTerbukaId(item.id)}
                              className="mt-2 block w-full text-left text-sm font-semibold text-[var(--text)] hover:underline"
                            >
                              {item.title}
                            </button>

                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                              <span>{item.assignee_name ?? TEKS_UI.papan.chipTanpaPj}</span>
                              {item.due_at ? (
                                <span className="font-mono-notula">{item.due_at.slice(0, 10)}</span>
                              ) : null}
                            </div>

                            <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5">
                              {KOLOM_PAPAN.filter((k) => k.key !== item.work_state).map(
                                (tujuan) => (
                                  <button
                                    key={tujuan.key}
                                    type="button"
                                    onClick={() => void pindahStatus(item, tujuan.key)}
                                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                                  >
                                    {'->'} {tujuan.label}
                                  </button>
                                ),
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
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
