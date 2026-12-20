import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
const JEDA_HOVER_MS = 160;
const LEBAR_KARTU_HOVER = 264;
const ESTIMASI_TINGGI_KARTU = 112;
const MARGIN_TEPI = 12;

function formatYmdLokal(tgl: Date): string {
  const th = tgl.getFullYear();
  const bl = String(tgl.getMonth() + 1).padStart(2, '0');
  const hr = String(tgl.getDate()).padStart(2, '0');
  return `${th}-${bl}-${hr}`;
}

function formatJamTenggat(iso: string): string | null {
  if (!iso || !iso.includes('T')) return null;
  const tgl = new Date(iso);
  if (Number.isNaN(tgl.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(tgl)
    .replace(':', '.');
}

export function hitungPosisiKartuKalender(
  rect: { left: number; right: number; top: number; bottom: number },
  viewportW: number,
  viewportH: number,
  cardW = LEBAR_KARTU_HOVER,
  cardH = ESTIMASI_TINGGI_KARTU,
): { top: number; left: number; diAtas: boolean } {
  let left = rect.left;
  if (left + cardW > viewportW - MARGIN_TEPI) {
    left = rect.right - cardW;
  }
  left = Math.max(MARGIN_TEPI, Math.min(viewportW - cardW - MARGIN_TEPI, left));

  let top = rect.bottom + 8;
  let diAtas = false;
  if (top + cardH > viewportH - MARGIN_TEPI && rect.top - 8 - cardH >= MARGIN_TEPI) {
    top = rect.top - 8 - cardH;
    diAtas = true;
  } else if (top + cardH > viewportH - MARGIN_TEPI) {
    top = Math.max(MARGIN_TEPI, viewportH - cardH - MARGIN_TEPI);
  }

  return { top, left, diAtas };
}

interface StateHoverKartu {
  ev: EventKalenderDto;
  top: number;
  left: number;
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
  const [hoverKartu, setHoverKartu] = useState<StateHoverKartu | null>(null);
  const timerHoverRef = useRef<number | null>(null);

  const hariIniYmd = formatYmdLokal(new Date());

  const batalHover = useCallback(() => {
    if (timerHoverRef.current !== null) {
      window.clearTimeout(timerHoverRef.current);
      timerHoverRef.current = null;
    }
    setHoverKartu(null);
  }, []);

  const tampilkanKartu = useCallback((el: HTMLElement, ev: EventKalenderDto) => {
    const rect = el.getBoundingClientRect();
    const pos = hitungPosisiKartuKalender(rect, window.innerWidth, window.innerHeight);
    setHoverKartu({ ev, top: pos.top, left: pos.left });
  }, []);

  useEffect(() => {
    const tanganiScroll = () => batalHover();
    const tanganiKeydown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') batalHover();
    };
    window.addEventListener('scroll', tanganiScroll, true);
    window.addEventListener('keydown', tanganiKeydown);
    return () => {
      window.removeEventListener('scroll', tanganiScroll, true);
      window.removeEventListener('keydown', tanganiKeydown);
      if (timerHoverRef.current !== null) {
        window.clearTimeout(timerHoverRef.current);
      }
    };
  }, [batalHover]);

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
    batalHover();
    setAcuan((lama) =>
      mode === 'minggu'
        ? new Date(lama.getFullYear(), lama.getMonth(), lama.getDate() + arah * 7)
        : new Date(lama.getFullYear(), lama.getMonth() + arah, 1),
    );
  };

  const ubahMode = (modeBaru: 'bulan' | 'minggu') => {
    batalHover();
    setMode(modeBaru);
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
            onClick={() => {
              batalHover();
              setAcuan(new Date());
            }}
            className="ml-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-hover)]"
          >
            {TEKS_UI.kalender.hariIni}
          </button>
        </div>

        <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => ubahMode('bulan')}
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
            onClick={() => ubahMode('minggu')}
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
                    aria-label={TEKS_UI.papan.chipTerlambat}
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
                      onClick={() => {
                        batalHover();
                        onKlikEvent(ev.id);
                      }}
                      onPointerEnter={(e) => {
                        if (
                          e.pointerType === 'touch' ||
                          window.matchMedia?.('(pointer: coarse)').matches
                        ) {
                          return;
                        }
                        const targetEl = e.currentTarget;
                        if (timerHoverRef.current !== null) {
                          window.clearTimeout(timerHoverRef.current);
                        }
                        timerHoverRef.current = window.setTimeout(() => {
                          tampilkanKartu(targetEl, ev);
                        }, JEDA_HOVER_MS);
                      }}
                      onPointerLeave={batalHover}
                      onFocus={(e) => {
                        if (e.currentTarget.matches?.(':focus-visible')) {
                          tampilkanKartu(e.currentTarget, ev);
                        }
                      }}
                      onBlur={batalHover}
                      style={{
                        backgroundColor: `var(--proj-${ev.project_color}-soft)`,
                        color: `var(--proj-${ev.project_color})`,
                      }}
                      className="flex w-full items-start justify-between gap-1.5 rounded-md px-2 py-1 text-left text-[11px] font-medium transition-[opacity,transform] duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-strong)]"
                    >
                      <span className="flex min-w-0 flex-1 items-start gap-1.5">
                        <span
                          className="mt-1 h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: `var(--proj-${ev.project_color})` }}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{ev.title}</span>
                          {mode === 'minggu' ? (
                            <span className="mt-0.5 hidden truncate text-[10px] font-normal opacity-80 sm:block">
                              {ev.project_name}
                            </span>
                          ) : null}
                        </span>
                      </span>
                      <span className="mt-0.5 shrink-0">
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

      {hoverKartu && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="tooltip"
              style={{
                top: `${hoverKartu.top}px`,
                left: `${hoverKartu.left}px`,
              }}
              className="notula-tooltip-masuk pointer-events-none fixed z-30 w-[264px] max-w-[calc(100vw-24px)] space-y-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left shadow-lg"
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: `var(--proj-${hoverKartu.ev.project_color})` }}
                  aria-hidden="true"
                />
                <span className="truncate">{hoverKartu.ev.project_name}</span>
              </div>

              <p className="text-[13px] leading-snug font-semibold text-[var(--text)]">
                {hoverKartu.ev.title}
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--text-muted)]">
                <span>{TEKS_UI.papan.jenisItem[hoverKartu.ev.kind]}</span>
                {hoverKartu.ev.assignee_name ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{hoverKartu.ev.assignee_name}</span>
                  </>
                ) : null}
                {formatJamTenggat(hoverKartu.ev.due_at) ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-notula">
                      {formatJamTenggat(hoverKartu.ev.due_at)}
                    </span>
                  </>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
