import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowSquareOut, GitMerge, X } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import {
  JENIS_ITEM,
  STATUS_KERJA,
  type ItemDto,
  type ItemKind,
  type OrangDto,
  type WorkState,
} from '@notula/shared';
import { useDetailItem, useGabungItem, usePisahItem, useSuntingItem } from '../hooks/useItem.js';
import { useAbaikanProposal, useTerimaProposal } from '../hooks/useProposal.js';
import { formatKalimatRiwayat } from '../lib/format-riwayat.js';
import { TEKS_UI } from '../strings/id.js';

export function SidePeekItem({
  itemId,
  projectId,
  daftarItemProyek,
  daftarOrang,
  onTutup,
  onNotifikasi,
}: {
  itemId: string | null;
  projectId: string;
  daftarItemProyek: ItemDto[];
  daftarOrang: OrangDto[];
  onTutup: () => void;
  onNotifikasi: (pesan: string, aksiUrungkan?: () => void) => void;
}) {
  const { data: detail, isLoading } = useDetailItem(itemId);
  const suntingItem = useSuntingItem({
    onGalatRollback: (msg) => onNotifikasi(msg),
  });
  const gabungItem = useGabungItem();
  const pisahItem = usePisahItem();
  const terimaProposal = useTerimaProposal();
  const abaikanProposal = useAbaikanProposal();

  const tombolTutupRef = useRef<HTMLButtonElement | null>(null);
  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [jenis, setJenis] = useState<ItemKind>('task');
  const [statusKerja, setStatusKerja] = useState<WorkState>('todo');
  const [pjId, setPjId] = useState('');
  const [pjBaru, setPjBaru] = useState('');
  const [tenggat, setTenggat] = useState('');
  const [targetGabung, setTargetGabung] = useState('');

  useEffect(() => {
    if (!detail?.item) return;
    setJudul(detail.item.title);
    setDeskripsi(detail.item.description ?? '');
    setJenis(detail.item.kind);
    setStatusKerja(detail.item.work_state);
    setPjId(detail.item.assignee_person_id ?? '');
    setPjBaru('');
    setTenggat(detail.item.due_at ? detail.item.due_at.slice(0, 10) : '');
    setTargetGabung('');
  }, [detail]);

  useEffect(() => {
    if (!itemId) return undefined;
    tombolTutupRef.current?.focus();
    const tanganiKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onTutup();
      }
    };
    window.addEventListener('keydown', tanganiKey);
    return () => window.removeEventListener('keydown', tanganiKey);
  }, [itemId, onTutup]);

  if (!itemId) return null;

  const kandidatGabung = daftarItemProyek.filter((i) => i.id !== itemId);

  const tanganiSimpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    await suntingItem.mutateAsync({
      id: detail.item.id,
      data: {
        title: judul,
        description: deskripsi,
        kind: jenis,
        work_state: statusKerja,
        ...(pjBaru.trim()
          ? { assignee_name: pjBaru.trim() }
          : { assignee_person_id: pjId || null }),
        due_at: tenggat ? `${tenggat}T09:00:00.000Z` : null,
      },
    });
    onNotifikasi('Perubahan item tersimpan.');
  };

  return createPortal(
    <div className="notula-backdrop-masuk fixed inset-0 z-40 flex justify-end bg-black/35">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup panel rincian"
        onClick={onTutup}
        className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
      />
      <dialog
        open
        aria-label={
          detail?.item ? `${detail.item.display_code} ${detail.item.title}` : 'Rincian item'
        }
        className="notula-panel-kanan-masuk relative z-10 m-0 flex h-full w-full max-w-[520px] flex-col overflow-y-auto border-0 border-l border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
          <span className="font-mono-notula text-xs font-semibold text-[var(--text-muted)]">
            {detail?.item.display_code ?? '...'}
          </span>
          <button
            ref={tombolTutupRef}
            type="button"
            onClick={onTutup}
            aria-label={TEKS_UI.sidePeek.tutup}
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <X size={16} />
          </button>
        </div>

        {isLoading || !detail ? (
          <div className="mt-5 space-y-3">
            <div className="h-8 rounded bg-[var(--surface-2)]" />
            <div className="h-24 rounded bg-[var(--surface-2)]" />
            <div className="h-24 rounded bg-[var(--surface-2)]" />
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            <form onSubmit={tanganiSimpan} className="space-y-4">
              <div>
                <label
                  htmlFor="sp-judul"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  {TEKS_UI.sidePeek.labelJudul}
                </label>
                <input
                  id="sp-judul"
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm font-medium text-[var(--text)]"
                />
              </div>

              <div>
                <label
                  htmlFor="sp-desc"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  {TEKS_UI.sidePeek.labelDeskripsi}
                </label>
                <textarea
                  id="sp-desc"
                  rows={2}
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sp-jenis"
                    className="block text-xs font-medium text-[var(--text-muted)]"
                  >
                    {TEKS_UI.sidePeek.labelJenis}
                  </label>
                  <select
                    id="sp-jenis"
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as ItemKind)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm text-[var(--text)]"
                  >
                    {JENIS_ITEM.map((j) => (
                      <option key={j} value={j}>
                        {TEKS_UI.papan.jenisItem[j]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sp-status"
                    className="block text-xs font-medium text-[var(--text-muted)]"
                  >
                    {TEKS_UI.sidePeek.labelStatusKerja}
                  </label>
                  <select
                    id="sp-status"
                    value={statusKerja}
                    onChange={(e) => setStatusKerja(e.target.value as WorkState)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm text-[var(--text)]"
                  >
                    {STATUS_KERJA.map((st) => (
                      <option key={st} value={st}>
                        {st === 'todo'
                          ? TEKS_UI.papan.kolomTodo
                          : st === 'doing'
                            ? TEKS_UI.papan.kolomDoing
                            : st === 'done'
                              ? TEKS_UI.papan.kolomDone
                              : TEKS_UI.papan.kolomDropped}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sp-pj"
                    className="block text-xs font-medium text-[var(--text-muted)]"
                  >
                    {TEKS_UI.sidePeek.labelPj}
                  </label>
                  <select
                    id="sp-pj"
                    value={pjId}
                    onChange={(e) => setPjId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm text-[var(--text)]"
                  >
                    <option value="">{TEKS_UI.koreksi.tanpaPj}</option>
                    {daftarOrang.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="sp-pj-baru"
                    className="block text-xs font-medium text-[var(--text-muted)]"
                  >
                    {TEKS_UI.sidePeek.labelPjBaru}
                  </label>
                  <input
                    id="sp-pj-baru"
                    type="text"
                    value={pjBaru}
                    onChange={(e) => setPjBaru(e.target.value)}
                    placeholder="Contoh: Dina"
                    className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-sm text-[var(--text)]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sp-tenggat"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  {TEKS_UI.sidePeek.labelTenggat}
                  {detail.item.due_raw ? ` (${detail.item.due_raw})` : ''}
                </label>
                <input
                  id="sp-tenggat"
                  type="date"
                  value={tenggat}
                  onChange={(e) => setTenggat(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </div>

              <button
                type="submit"
                disabled={suntingItem.isPending}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                {TEKS_UI.sidePeek.simpan}
              </button>
            </form>

            {/* Bukti lintas sumber */}
            <section className="space-y-2.5 border-t border-[var(--border)] pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {TEKS_UI.sidePeek.buktiJudul} ({detail.mentions.length})
              </h2>
              <div className="space-y-2">
                {detail.mentions.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs"
                  >
                    <p className="leading-relaxed text-[var(--text)]">"{m.quote}"</p>
                    <div className="mt-2 flex items-center justify-between text-[var(--text-muted)]">
                      <span>
                        {m.source_title ?? 'Sumber catatan'}
                        {m.segment_idx ? ` · #${String(m.segment_idx).padStart(3, '0')}` : ''}
                      </span>
                      <Link
                        to={`/projects/${projectId}/sources/${m.source_id}${m.segment_idx ? `?seg=${m.segment_idx}` : ''}`}
                        className="inline-flex items-center gap-1 font-medium text-[var(--info)] hover:underline"
                      >
                        <span>{TEKS_UI.sidePeek.lihatDiSumber}</span>
                        <ArrowSquareOut size={13} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Usulan status */}
            {detail.proposals.some((p) => p.status === 'pending') ? (
              <section className="space-y-2 border-t border-[var(--border)] pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  {TEKS_UI.koreksi.usulanStatusJudul}
                </h2>
                {detail.proposals
                  .filter((p) => p.status === 'pending')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--warning)] bg-[var(--warning-soft)] p-3 text-xs"
                    >
                      <span>{p.proposal_type.replace('_', ' ')}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void terimaProposal.mutateAsync(p.id)}
                          className="rounded bg-[var(--action)] px-2.5 py-1 font-medium text-[var(--action-contrast)]"
                        >
                          {TEKS_UI.koreksi.setujuiUsulan}
                        </button>
                        <button
                          type="button"
                          onClick={() => void abaikanProposal.mutateAsync(p.id)}
                          className="rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1"
                        >
                          {TEKS_UI.koreksi.abaikanUsulan}
                        </button>
                      </div>
                    </div>
                  ))}
              </section>
            ) : null}

            {/* Gabung / Pisah */}
            <section className="space-y-3 border-t border-[var(--border)] pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {TEKS_UI.sidePeek.gabungJudul}
              </h2>

              {detail.merged_children.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-[var(--text-muted)]">
                    {TEKS_UI.sidePeek.anakTergabung}
                  </p>
                  {detail.merged_children.map((anak) => (
                    <div
                      key={anak.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
                    >
                      <span className="truncate">
                        <strong className="font-mono-notula">{anak.display_code}</strong> -{' '}
                        {anak.title}
                      </span>
                      <button
                        type="button"
                        onClick={() => void pisahItem.mutateAsync(anak.id)}
                        className="shrink-0 rounded border border-[var(--border)] px-2 py-1 text-xs hover:bg-[var(--surface-hover)]"
                      >
                        {TEKS_UI.sidePeek.tombolPisah}
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {kandidatGabung.length > 0 ? (
                <div className="flex gap-2">
                  <select
                    aria-label={TEKS_UI.sidePeek.gabungDengan}
                    value={targetGabung}
                    onChange={(e) => setTargetGabung(e.target.value)}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs text-[var(--text)]"
                  >
                    <option value="">{TEKS_UI.sidePeek.gabungDengan}</option>
                    {kandidatGabung.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.display_code} - {k.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!targetGabung || gabungItem.isPending}
                    onClick={async () => {
                      if (!targetGabung) return;
                      const idSekarang = detail.item.id;
                      await gabungItem.mutateAsync({
                        sourceItemId: idSekarang,
                        targetItemId: targetGabung,
                      });
                      onNotifikasi(TEKS_UI.sidePeek.toastGabung, () => {
                        void pisahItem.mutateAsync(idSekarang);
                      });
                      onTutup();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border)] px-3 text-xs font-medium hover:bg-[var(--surface-hover)] disabled:opacity-50"
                  >
                    <GitMerge size={14} />
                    <span>{TEKS_UI.sidePeek.tombolGabung}</span>
                  </button>
                </div>
              ) : null}
            </section>

            {/* Riwayat */}
            <section className="space-y-2 border-t border-[var(--border)] pt-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                {TEKS_UI.sidePeek.riwayatJudul}
              </h2>
              <ul className="space-y-2 text-xs text-[var(--text-muted)]">
                {detail.events.map((ev) => (
                  <li key={ev.id} className="flex items-start justify-between gap-2">
                    <span className="text-[var(--text)]">{formatKalimatRiwayat(ev)}</span>
                    <span className="font-mono-notula shrink-0 text-[11px] text-[var(--text-muted)]">
                      {ev.created_at.slice(0, 16).replace('T', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}
      </dialog>
    </div>,
    document.body,
  );
}
