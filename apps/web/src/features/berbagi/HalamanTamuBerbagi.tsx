import { useRef, useState } from 'react';
import {
  ArrowCounterClockwise,
  CalendarBlank,
  Check,
  Kanban,
  Play,
} from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import type { EventKalenderDto, ItemDto, WorkState } from '@notula/shared';
import { ResponStatus } from '../../components/ilustrasi/ResponStatus.js';
import { GridKalender } from '../../components/GridKalender.js';
import { IkonJenisItem } from '../../components/ikon/IkonNotula.js';
import { MerekNotula } from '../../components/MerekNotula.js';
import { PenandaProyek } from '../../components/PenandaProyek.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useDataTamu, useMutasiTamu } from '../../hooks/useBerbagi.js';
import { TEKS_UI } from '../../strings/id.js';

const KOLOM_TAMU: Array<{ key: WorkState; label: string }> = [
  { key: 'todo', label: TEKS_UI.papan.kolomTodo },
  { key: 'doing', label: TEKS_UI.papan.kolomDoing },
  { key: 'done', label: TEKS_UI.papan.kolomDone },
];

function labelStatus(state: WorkState): string {
  return KOLOM_TAMU.find((k) => k.key === state)?.label ?? state;
}

function ambilInfoTombolStatus(
  tujuan: WorkState,
): { label: string; ikon: typeof Play; kelasHover: string } {
  if (tujuan === 'done') {
    return {
      label: TEKS_UI.papan.kolomDone,
      ikon: Check,
      kelasHover: 'hover:bg-[var(--success-soft)] hover:text-[var(--success)]',
    };
  }
  if (tujuan === 'doing') {
    return {
      label: TEKS_UI.papan.kolomDoing,
      ikon: Play,
      kelasHover: 'hover:bg-[var(--info-soft)] hover:text-[var(--info)]',
    };
  }
  return {
    label: TEKS_UI.papan.kolomTodo,
    ikon: ArrowCounterClockwise,
    kelasHover: 'hover:bg-[var(--surface-hover)] hover:text-[var(--text)]',
  };
}

export function HalamanTamuBerbagi() {
  const { token } = useParams();
  const { data, isLoading, isError } = useDataTamu(token);
  const mutasiTamu = useMutasiTamu(token);
  const [tampilan, setTampilan] = useState<'board' | 'calendar'>('board');
  const [statusAktif, setStatusAktif] = useState<WorkState>('todo');
  const [itemTerpilih, setItemTerpilih] = useState<ItemDto | null>(null);
  const tabRefs = useRef<Partial<Record<WorkState, HTMLButtonElement | null>>>({});

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
        {TEKS_UI.sedangMemuat}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 py-8 text-center text-[var(--text)]">
        <ResponStatus
          status="403"
          tagJudul="h1"
          judul={TEKS_UI.berbagi.tamuTidakDitemukanJudul}
          deskripsi={TEKS_UI.berbagi.tamuTidakDitemukanIsi}
        >
          <Link
            to="/"
            className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
          >
            {TEKS_UI.privasi.kembali}
          </Link>
        </ResponStatus>
      </div>
    );
  }

  const bolehSunting = data.permission === 'edit';
  const sekarangIso = new Date().toISOString();
  const eventKalender: EventKalenderDto[] = data.items
    .filter((i) => Boolean(i.due_at))
    .map((i) => ({
      id: i.id,
      project_id: data.project.id,
      project_name: data.project.name,
      project_color: data.project.color,
      display_number: i.display_number,
      display_code: i.display_code,
      kind: i.kind,
      title: i.title,
      work_state: i.work_state,
      assignee_name: i.assignee_name ?? null,
      due_at: i.due_at!,
      due_raw: i.due_raw,
    }));

  const ubahStatus = async (itemId: string, workState: WorkState) => {
    if (!bolehSunting) return;
    await mutasiTamu.mutateAsync({ itemId, data: { work_state: workState } });
    setItemTerpilih((prev) => (prev && prev.id === itemId ? { ...prev, work_state: workState } : prev));
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Banner tenang tamu incognito */}
      <div className="border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs text-[var(--text)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-semibold">
              <MerekNotula />
            </span>
            <span className="text-[var(--text-muted)]">-</span>
            <span>
              Kamu masuk sebagai <strong>{data.guest_alias}</strong> ·{' '}
              {bolehSunting ? TEKS_UI.berbagi.tamuBannerEdit : TEKS_UI.berbagi.tamuBannerLihat}
            </span>
          </div>
          <TombolTema />
        </div>
      </div>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-4">
          <div>
            <PenandaProyek warna={data.project.color} tampilkanLabel />
            <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">
              {data.source ? data.source.title : data.project.name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{data.project.focus_summary}</p>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setTampilan('board')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                tampilan === 'board'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <Kanban size={14} />
              <span>{TEKS_UI.ruangProyek.menuPapanTugas}</span>
            </button>
            <button
              type="button"
              onClick={() => setTampilan('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                tampilan === 'calendar'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <CalendarBlank size={14} />
              <span>{TEKS_UI.ruangProyek.menuKalender}</span>
            </button>
          </div>
        </header>

        {tampilan === 'board' ? (
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Status pengerjaan item"
              className="flex items-center gap-2 overflow-x-auto pb-1"
            >
              {KOLOM_TAMU.map((kolom, idxKol) => {
                const isAktif = statusAktif === kolom.key;
                const jumlah = data.items.filter((i) => i.work_state === kolom.key).length;

                return (
                  <button
                    key={kolom.key}
                    ref={(el) => {
                      tabRefs.current[kolom.key] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`tab-tamu-${kolom.key}`}
                    aria-selected={isAktif}
                    aria-controls={`panel-tamu-${kolom.key}`}
                    tabIndex={isAktif ? 0 : -1}
                    onClick={() => setStatusAktif(kolom.key)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                        e.preventDefault();
                        const arah = e.key === 'ArrowRight' ? 1 : -1;
                        const berikut =
                          KOLOM_TAMU[(idxKol + arah + KOLOM_TAMU.length) % KOLOM_TAMU.length]!;
                        setStatusAktif(berikut.key);
                        tabRefs.current[berikut.key]?.focus();
                      }
                    }}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
                      isAktif
                        ? 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)] shadow-xs'
                        : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                    }`}
                  >
                    <span>{kolom.label}</span>
                    <span className="font-mono-notula rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-xs text-[var(--text-muted)]">
                      {jumlah}
                    </span>
                  </button>
                );
              })}
            </div>

            {(() => {
              const isiTabAktif = data.items.filter((i) => i.work_state === statusAktif);

              return (
                <section
                  key={statusAktif}
                  role="tabpanel"
                  id={`panel-tamu-${statusAktif}`}
                  aria-labelledby={`tab-tamu-${statusAktif}`}
                  className="notula-konten-masuk"
                >
                  {isiTabAktif.length === 0 ? (
                    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
                      <p className="text-sm text-[var(--text-muted)]">
                        {TEKS_UI.papan.kosongKolom}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {isiTabAktif.map((item) => {
                        const terlambat = Boolean(
                          item.due_at && item.due_at < sekarangIso && item.work_state !== 'done',
                        );

                        return (
                          <article
                            key={item.id}
                            onClick={() => setItemTerpilih(item)}
                            className="flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] transition-[border-color] duration-150 hover:border-[var(--border-strong)]"
                          >
                            <div className="flex flex-1 flex-col p-4 pb-3.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                                  {item.display_code}
                                </span>
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  {terlambat ? (
                                    <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--danger)]">
                                      {TEKS_UI.papan.chipTerlambat}
                                    </span>
                                  ) : null}
                                  <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                                    <IkonJenisItem
                                      jenis={item.kind}
                                      size={14}
                                      className="text-[var(--text-muted)]"
                                    />
                                    <span>{TEKS_UI.papan.jenisItem[item.kind]}</span>
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setItemTerpilih(item);
                                }}
                                className="mt-2.5 block w-full text-left text-sm leading-relaxed font-medium text-[var(--text)] hover:underline"
                              >
                                {item.title}
                              </button>

                              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-[var(--text-muted)]">
                                <span>{item.assignee_name ?? TEKS_UI.papan.chipTanpaPj}</span>
                                {item.due_at ? (
                                  <span className="font-mono-notula">
                                    {item.due_at.slice(0, 10)}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            {bolehSunting ? (
                              <div className="mt-auto grid grid-cols-2 divide-x divide-[var(--border)] border-t border-[var(--border)]">
                                {KOLOM_TAMU.filter((t) => t.key !== item.work_state).map(
                                  (tujuan) => {
                                    const info = ambilInfoTombolStatus(tujuan.key);
                                    const Ikon = info.ikon;
                                    return (
                                      <button
                                        key={tujuan.key}
                                        type="button"
                                        disabled={mutasiTamu.isPending}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          void ubahStatus(item.id, tujuan.key);
                                        }}
                                        className={`inline-flex h-10 items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors disabled:opacity-50 sm:h-9 ${info.kelasHover}`}
                                      >
                                        <Ikon size={13} />
                                        <span>{info.label}</span>
                                      </button>
                                    );
                                  },
                                )}
                              </div>
                            ) : null}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })()}
          </div>
        ) : (
          <GridKalender
            events={eventKalender}
            onKlikEvent={(id) => {
              const cocok = data.items.find((x) => x.id === id) ?? null;
              setItemTerpilih(cocok);
            }}
          />
        )}

        {itemTerpilih ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                    {itemTerpilih.display_code}
                  </span>
                  <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                    {labelStatus(itemTerpilih.work_state)}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold">{itemTerpilih.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setItemTerpilih(null)}
                className="rounded-lg border border-[var(--border)] px-3 py-1 text-xs"
              >
                Tutup
              </button>
            </div>
            <div className="mt-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--text-muted)]">
                {TEKS_UI.sidePeek.buktiJudul}
              </p>
              {(itemTerpilih.mentions ?? []).map((m) => (
                <p
                  key={m.id}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs"
                >
                  "{m.quote}"
                </p>
              ))}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
