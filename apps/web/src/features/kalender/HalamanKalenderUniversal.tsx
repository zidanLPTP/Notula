import { useCallback, useState } from 'react';
import { GridKalender } from '../../components/GridKalender.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { SidePeekItem } from '../../components/SidePeekItem.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { useDaftarItem } from '../../hooks/useItem.js';
import { useKalender } from '../../hooks/useKalenderDanCari.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanKalenderUniversal() {
  const { data: daftarProyek = [] } = useDaftarProyek();
  const [filterProyekId, setFilterProyekId] = useState('');
  const [itemTerbukaId, setItemTerbukaId] = useState<string | null>(null);
  const [toast, setToast] = useState<DataToast | null>(null);

  const { data: events = [], isLoading } = useKalender({
    ...(filterProyekId ? { project_id: filterProyekId } : {}),
  });

  const eventTerpilih = events.find((e) => e.id === itemTerbukaId);
  const { data: daftarOrang = [] } = useDaftarOrang(eventTerpilih?.project_id);
  const { data: daftarItemProyek = [] } = useDaftarItem({
    project_id: eventTerpilih?.project_id,
    review_state: 'confirmed',
  });

  const tampilkanToast = useCallback((pesan: string, aksiUrungkan?: () => void) => {
    setToast({ id: Date.now(), pesan, aksiUrungkan, labelAksi: TEKS_UI.koreksi.toastUrungkan });
  }, []);

  return (
    <KerangkaSidebar daftarProyek={daftarProyek}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.kalender.judulUniversal}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {TEKS_UI.kalender.subjudulUniversal}
            </p>
          </div>

          <select
            aria-label="Filter proyek kalender"
            value={filterProyekId}
            onChange={(e) => setFilterProyekId(e.target.value)}
            className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
          >
            <option value="">{TEKS_UI.kalender.semuaProyek}</option>
            {daftarProyek.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </header>

        {isLoading ? (
          <div className="h-96 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
        ) : (
          <GridKalender events={events} onKlikEvent={(id) => setItemTerbukaId(id)} />
        )}
      </div>

      {eventTerpilih ? (
        <SidePeekItem
          itemId={itemTerbukaId}
          projectId={eventTerpilih.project_id}
          daftarItemProyek={daftarItemProyek}
          daftarOrang={daftarOrang}
          onTutup={() => setItemTerbukaId(null)}
          onNotifikasi={tampilkanToast}
        />
      ) : null}
      <ToastUndo toast={toast} onTutup={() => setToast(null)} />
    </KerangkaSidebar>
  );
}
