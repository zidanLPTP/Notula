import { useMemo, useState } from 'react';
import { CaretLeft, CaretRight, CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import type { EventKalenderDto } from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';

const NAMA_HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatYmdLokal(tgl: Date): string {
  const th = tgl.getFullYear();
  const bl = String(tgl.getMonth() + 1).padStart(2, '0');
  const hr = String(tgl.getDate()).padStart(2, '0');
  return `${th}-${bl}-${hr}`;
}

export function GridKalender({
  events,
  onKlikEvent,
  modeAwal = 'bulan',
}: {
  events: EventKalenderDto[];
  onKlikEvent: (itemId: string) => void;
  modeAwal?: 'bulan' | 'minggu';
}) {
  const [mode, setMode] = useState<'bulan' | 'minggu'>(modeAwal);
  const [acuan, setAcuan] = useState(() => new Date());

  const hariIniYmd = formatYmdLokal(new Date());

  const daftarHari = useMemo(() => {
    if (mode === 'minggu') {
      const hariKe = (acuan.getDay() + 6) % 7; // Senin = 0
      const senin = new Date(acuan.getFullYear(), acuan.getMonth(), acuan.getDate() - hariKe);
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(senin.getFullYear(), senin.getMonth(), senin.getDate() + i);
        return { tanggal: d, ymd: formatYmdLokal(d), diBulanAktif: true };
      });
    }

    const awalBulan = new Date(acuan.getFullYear(), acuan.getMonth(), 1);
    const offsetSenin = (awalBulan.getDay() + 6) % 7;
    const mulaiGrid = new Date(awalBulan.getFullYear(), awalBulan.getMonth(), 1 - offsetSenin);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(mulaiGrid.getFullYear(), mulaiGrid.getMonth(), mulaiGrid.getDate() + i);
      return {
        tanggal: d,
        ymd: formatYmdLokal(d),
        diBulanAktif: d.getMonth() === acuan.getMonth(),
      };
    });
  }, [acuan, mode]);

  const petaEvent = useMemo(() => {
    const peta = new Map<string, EventKalenderDto[]>();
    for (const ev of events) {
      const kunci = ev.due_at.slice(0, 10);
      const list = peta.get(kunci) ?? [];
      list.push(ev);
      peta.set(kunci, list);
    }
    return peta;
  }, [events]);

  const geserPeriode = (arah: -1 | 1) => {
    setAcuan((lama) =>
      mode === 'minggu'
        ? new Date(lama.getFullYear(), lama.getMonth(), lama.getDate() + arah * 7)
        : new Date(lama.getFullYear(), lama.getMonth() + arah, 1),
    );
  };

  return (
    <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => geserPeriode(-1)}
            aria-label={TEKS_UI.kalender.sebelumnya}
            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)]"
          >
            <CaretLeft size={15} />
          </button>
          <h2 className="min-w-[150px] text-center text-sm font-semibold text-[var(--text)]">
            {NAMA_BULAN[acuan.getMonth()]} {acuan.getFullYear()}
          </h2>
          <button
            type="button"
            onClick={() => geserPeriode(1)}
            aria-label={TEKS_UI.kalender.berikutnya}
            className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-[var(--border)] hover:bg-[var(--surface-hover)]"
          >
            <CaretRight size={15} />
          </button>
          <button
            type="button"
            onClick={() => setAcuan(new Date())}
            className="ml-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-hover)]"
          >
            {TEKS_UI.kalender.hariIni}
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setMode('bulan')}
            className={`rounded-md px-3 py-1 ${
              mode === 'bulan'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {TEKS_UI.kalender.modeBulan}
          </button>
          <button
            type="button"
            onClick={() => setMode('minggu')}
            className={`rounded-md px-3 py-1 ${
              mode === 'minggu'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {TEKS_UI.kalender.modeMinggu}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--border)]">
        {NAMA_HARI.map((hari) => (
          <div
            key={hari}
            className="bg-[var(--surface-2)] px-2 py-1.5 text-center text-xs font-medium text-[var(--text-muted)]"
          >
            {hari}
          </div>
        ))}

        {daftarHari.map((sel) => {
          const itemHari = petaEvent.get(sel.ymd) ?? [];
          const isHariIni = sel.ymd === hariIniYmd;
          const adaTerlambat = itemHari.some(
            (ev) => ev.due_at.slice(0, 10) < hariIniYmd && ev.work_state !== 'done',
          );

          return (
            <div
              key={sel.ymd}
              className={`min-h-[96px] bg-[var(--surface)] p-1.5 ${
                sel.diBulanAktif ? '' : 'opacity-50'
              }`}
            >
              <div className="mb-1 flex items-center justify-between">
                <span
                  className={`font-mono-notula inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                    isHariIni
                      ? 'bg-[var(--action)] font-semibold text-[var(--action-contrast)]'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {sel.tanggal.getDate()}
                </span>
                {adaTerlambat ? (
                  <span
                    className="h-2 w-2 rounded-full bg-[var(--danger)]"
                    title={TEKS_UI.papan.chipTerlambat}
                  />
                ) : null}
              </div>

              <div className="space-y-1">
                {itemHari.map((ev) => {
                  const terlambat = ev.due_at.slice(0, 10) < hariIniYmd && ev.work_state !== 'done';
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onKlikEvent(ev.id)}
                      style={{
                        borderLeftColor: `var(--proj-${ev.project_color})`,
                        backgroundColor: `var(--proj-${ev.project_color}-soft)`,
                        color: `var(--proj-${ev.project_color})`,
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded border-l-[3px] px-1.5 py-1 text-left text-[11px] font-medium hover:opacity-85"
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: `var(--proj-${ev.project_color})` }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{ev.title}</span>
                      </span>
                      <span className="shrink-0">
                        {ev.work_state === 'done' ? (
                          <CheckCircle size={12} aria-label="Selesai" />
                        ) : terlambat ? (
                          <WarningCircle size={12} aria-label="Terlambat" />
                        ) : (
                          <Clock size={12} aria-label="Terjadwal" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
