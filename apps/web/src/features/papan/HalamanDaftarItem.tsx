import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowsDownUp, MagnifyingGlass } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import type { ItemDto } from '@notula/shared';
import { IkonJenisItem } from '../../components/ikon/IkonNotula.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  NILAI_FILTER_TANPA_PJ,
  PilFilterCepatItem,
  saringItemCepat,
  type StateFilterCepat,
} from '../../components/PilFilterCepatItem.js';
import { SidePeekItem } from '../../components/SidePeekItem.js';
import { SkeletonDaftarTabel } from '../../components/SkeletonLayar.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { useDaftarItem } from '../../hooks/useItem.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { TEKS_UI } from '../../strings/id.js';

type KunciUrut = 'display_number' | 'title' | 'kind' | 'due_at' | 'work_state';

export function HalamanDaftarItem() {
  const { id: projectId } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarOrang = [] } = useDaftarOrang(projectId);

  const [cariMentah, setCariMentah] = useState('');
  const [cariDebounced, setCariDebounced] = useState('');
  const [urutOleh, setUrutOleh] = useState<KunciUrut>('display_number');
  const [arahNaik, setArahNaik] = useState(true);
  const [filterPj, setFilterPj] = useState('');
  const [filterCepat, setFilterCepat] = useState<StateFilterCepat>({
    tanpaPj: false,
    terlambat: false,
    mingguIni: false,
  });
  const [itemTerbukaId, setItemTerbukaId] = useState<string | null>(null);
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
    ...(filterCepat.tanpaPj
      ? { assignee: 'unassigned' }
      : filterPj
        ? { assignee: filterPj }
        : {}),
    ...(cariDebounced ? { q: cariDebounced } : {}),
  });

  const tampilkanToast = useCallback((pesan: string, aksiUrungkan?: () => void) => {
    setToast({ id: Date.now(), pesan, aksiUrungkan, labelAksi: TEKS_UI.koreksi.toastUrungkan });
  }, []);

  const dataTerurut = useMemo(() => {
    const salinan = saringItemCepat(daftarItem, filterCepat);
    salinan.sort((a: ItemDto, b: ItemDto) => {
      let cmp = 0;
      if (urutOleh === 'display_number') {
        cmp = a.display_number - b.display_number;
      } else {
        const va = String(a[urutOleh] ?? 'zzzz');
        const vb = String(b[urutOleh] ?? 'zzzz');
        cmp = va.localeCompare(vb);
      }
      return arahNaik ? cmp : -cmp;
    });
    return salinan;
  }, [arahNaik, daftarItem, filterCepat, urutOleh]);

  const ubahUrutan = (kunci: KunciUrut) => {
    if (urutOleh === kunci) {
      setArahNaik((v) => !v);
    } else {
      setUrutOleh(kunci);
      setArahNaik(true);
    }
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.papan.judulDaftar}
            </h1>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-medium">
              <Link
                to={`/projects/${projectId}/board`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuPapanTugas}
              </Link>
              <span className="rounded-md bg-[var(--surface-active)] px-2.5 py-1 text-[var(--text)]">
                {TEKS_UI.ruangProyek.menuDaftar}
              </span>
              <Link
                to={`/projects/${projectId}/calendar`}
                className="rounded-md px-2.5 py-1 text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {TEKS_UI.ruangProyek.menuKalender}
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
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
          <SkeletonDaftarTabel />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => ubahUrutan('display_number')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                    >
                      <span>Kode</span>
                      <ArrowsDownUp size={12} />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => ubahUrutan('title')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                    >
                      <span>Judul</span>
                      <ArrowsDownUp size={12} />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => ubahUrutan('kind')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                    >
                      <span>Jenis</span>
                      <ArrowsDownUp size={12} />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">Penanggung jawab</th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => ubahUrutan('due_at')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                    >
                      <span>Tenggat</span>
                      <ArrowsDownUp size={12} />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => ubahUrutan('work_state')}
                      className="inline-flex items-center gap-1 hover:text-[var(--text)]"
                    >
                      <span>Status</span>
                      <ArrowsDownUp size={12} />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {dataTerurut.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-sm text-[var(--text-muted)]"
                    >
                      {TEKS_UI.papan.kosongPapanJudul}
                    </td>
                  </tr>
                ) : (
                  dataTerurut.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setItemTerbukaId(item.id)}
                      className="cursor-pointer hover:bg-[var(--surface-hover)]"
                    >
                      <td className="font-mono-notula px-4 py-3 text-xs font-semibold text-[var(--text-muted)]">
                        {item.display_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text)]">{item.title}</td>
                      <td className="px-4 py-3 text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <IkonJenisItem jenis={item.kind} size={14} />
                          <span>{TEKS_UI.papan.jenisItem[item.kind]}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--text)]">
                        {item.assignee_name ?? '-'}
                      </td>
                      <td className="font-mono-notula px-4 py-3 text-xs text-[var(--text-muted)]">
                        {item.due_at ? item.due_at.slice(0, 10) : '-'}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-[var(--text)]">
                        {item.work_state === 'todo'
                          ? TEKS_UI.papan.kolomTodo
                          : item.work_state === 'doing'
                            ? TEKS_UI.papan.kolomDoing
                            : item.work_state === 'done'
                              ? TEKS_UI.papan.kolomDone
                              : TEKS_UI.papan.kolomDropped}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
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
