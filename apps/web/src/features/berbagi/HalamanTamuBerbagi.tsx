import { useState } from 'react';
import { CalendarBlank, Kanban, ListBullets } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import type { EventKalenderDto, ItemDto, WorkState } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { GridKalender } from '../../components/GridKalender.js';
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

export function HalamanTamuBerbagi() {
  const { token } = useParams();
  const { data, isLoading, isError } = useDataTamu(token);
  const mutasiTamu = useMutasiTamu(token);
  const [tampilan, setTampilan] = useState<'board' | 'calendar' | 'list'>('board');
  const [itemTerpilih, setItemTerpilih] = useState<ItemDto | null>(null);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] text-sm text-[var(--text-muted)]">
        {TEKS_UI.sedangMemuat}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg)] px-4 text-center text-[var(--text)]">
        <AnimasiLottie
          jenis="bingung"
          label={TEKS_UI.berbagi.tamuTidakDitemukanJudul}
          ukuran={110}
        />
        <h1 className="mt-4 text-2xl font-semibold">{TEKS_UI.berbagi.tamuTidakDitemukanJudul}</h1>
        <p className="mt-2 max-w-[46ch] text-sm text-[var(--text-muted)]">
          {TEKS_UI.berbagi.tamuTidakDitemukanIsi}
        </p>
        <Link
          to="/"
          className="mt-5 inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
        >
          {TEKS_UI.privasi.kembali}
        </Link>
      </div>
    );
  }

  const bolehSunting = data.permission === 'edit';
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
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                tampilan === 'board'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Kanban size={14} />
              <span>{TEKS_UI.ruangProyek.menuPapanTugas}</span>
            </button>
            <button
              type="button"
              onClick={() => setTampilan('calendar')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                tampilan === 'calendar'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <CalendarBlank size={14} />
              <span>{TEKS_UI.ruangProyek.menuKalender}</span>
            </button>
            <button
              type="button"
              onClick={() => setTampilan('list')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 ${
                tampilan === 'list'
                  ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <ListBullets size={14} />
              <span>{TEKS_UI.ruangProyek.menuDaftar}</span>
            </button>
          </div>
        </header>

        {tampilan === 'board' ? (
          <div className="grid gap-4 md:grid-cols-3">
            {KOLOM_TAMU.map((kol) => {
              const isi = data.items.filter((i) => i.work_state === kol.key);
              return (
                <section
                  key={kol.key}
                  className="space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3"
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-sm font-semibold">{kol.label}</h2>
                    <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                      {isi.length}
                    </span>
                  </div>
                  {isi.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span className="font-mono-notula font-semibold">{item.display_code}</span>
                        <span>{TEKS_UI.papan.jenisItem[item.kind]}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setItemTerpilih(item)}
                        className="mt-1.5 block w-full text-left text-sm font-semibold hover:underline"
                      >
                        {item.title}
                      </button>
                      <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span>{item.assignee_name ?? TEKS_UI.papan.chipTanpaPj}</span>
                        {item.due_at ? (
                          <span className="font-mono-notula">{item.due_at.slice(0, 10)}</span>
                        ) : null}
                      </div>
                      {bolehSunting ? (
                        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2">
                          {KOLOM_TAMU.filter((t) => t.key !== item.work_state).map((t) => (
                            <button
                              key={t.key}
                              type="button"
                              onClick={() => void ubahStatus(item.id, t.key)}
                              className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--surface-hover)]"
                            >
                              {'->'} {t.label}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </section>
              );
            })}
          </div>
        ) : tampilan === 'calendar' ? (
          <GridKalender
            events={eventKalender}
            onKlikEvent={(id) => {
              const cocok = data.items.find((x) => x.id === id) ?? null;
              setItemTerpilih(cocok);
            }}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text-muted)]">
                  <th className="px-4 py-3 font-medium">Kode</th>
                  <th className="px-4 py-3 font-medium">Judul</th>
                  <th className="px-4 py-3 font-medium">Penanggung jawab</th>
                  <th className="px-4 py-3 font-medium">Tenggat</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {data.items.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setItemTerpilih(item)}
                    className="cursor-pointer hover:bg-[var(--surface-hover)]"
                  >
                    <td className="font-mono-notula px-4 py-3 text-xs text-[var(--text-muted)]">
                      {item.display_code}
                    </td>
                    <td className="px-4 py-3 font-medium">{item.title}</td>
                    <td className="px-4 py-3 text-xs">{item.assignee_name ?? '-'}</td>
                    <td className="font-mono-notula px-4 py-3 text-xs text-[var(--text-muted)]">
                      {item.due_at ? item.due_at.slice(0, 10) : '-'}
                    </td>
                    <td className="px-4 py-3 text-xs">{item.work_state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {itemTerpilih ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                  {itemTerpilih.display_code}
                </span>
                <h3 className="text-base font-semibold">{itemTerpilih.title}</h3>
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
