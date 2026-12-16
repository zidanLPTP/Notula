import { useEffect, useState } from 'react';
import type { ItemDto, OverridesGabungDto, ProposalItemDto } from '@notula/shared';
import { useDetailItem } from '../hooks/useItem.js';
import { useTerimaProposal } from '../hooks/useProposal.js';
import { TEKS_UI } from '../strings/id.js';
import { ModalAksesibel } from './ModalAksesibel.js';

export function ModalTinjauGabung({
  proposal,
  drafBaru,
  onTutup,
  onSukses,
}: {
  proposal: ProposalItemDto | null;
  drafBaru: ItemDto | null;
  onTutup: () => void;
  onSukses?: (pesan: string) => void;
}) {
  const { data: detailLama, isLoading } = useDetailItem(proposal?.target_item_id ?? null);
  const terimaProposal = useTerimaProposal();

  const [pakaiJudulBaru, setPakaiJudulBaru] = useState(false);
  const [pakaiPjBaru, setPakaiPjBaru] = useState(false);
  const [pakaiTenggatBaru, setPakaiTenggatBaru] = useState(false);

  useEffect(() => {
    setPakaiJudulBaru(false);
    setPakaiPjBaru(false);
    setPakaiTenggatBaru(false);
  }, [proposal?.id]);

  const itemLama = detailLama?.item;

  const tanganiGabung = async () => {
    if (!proposal || !drafBaru) return;
    const overrides: OverridesGabungDto = {};
    if (pakaiJudulBaru) overrides.title = drafBaru.title;
    if (pakaiPjBaru) overrides.assignee_person_id = drafBaru.assignee_person_id;
    if (pakaiTenggatBaru) overrides.due_at = drafBaru.due_at;

    await terimaProposal.mutateAsync({
      proposalId: proposal.id,
      ...(Object.keys(overrides).length > 0 ? { overrides } : {}),
    });
    onSukses?.(TEKS_UI.sidePeek.toastGabung);
    onTutup();
  };

  return (
    <ModalAksesibel
      terbuka={Boolean(proposal && drafBaru)}
      onTutup={onTutup}
      judul={TEKS_UI.koreksi.tinjauGabungJudul}
    >
      {proposal && drafBaru ? (
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-muted)]">
            {TEKS_UI.koreksi.tinjauGabungSubjudul}
          </p>

          {isLoading ? (
            <div className="h-36 rounded-xl bg-[var(--surface-2)]" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs">
                <div className="font-semibold text-[var(--text)]">
                  {TEKS_UI.koreksi.kolomItemLama}
                </div>
                <div className="font-mono-notula mt-1 text-[11px] text-[var(--text-muted)]">
                  {itemLama?.display_code ?? proposal.target_display_code ?? ''}
                </div>
                <div className="mt-2 font-medium text-[var(--text)]">
                  {itemLama?.title ?? proposal.target_title}
                </div>
                <div className="mt-2 space-y-1 text-[var(--text-muted)]">
                  <div>PJ: {itemLama?.assignee_name ?? TEKS_UI.koreksi.tanpaPj}</div>
                  <div>
                    Tenggat: {itemLama?.due_at ? itemLama.due_at.slice(0, 10) : '-'}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 text-xs">
                <div className="font-semibold text-[var(--text)]">
                  {TEKS_UI.koreksi.kolomTemuanBaru}
                </div>
                <div className="font-mono-notula mt-1 text-[11px] text-[var(--text-muted)]">
                  {drafBaru.display_code}
                </div>
                <div className="mt-2 font-medium text-[var(--text)]">{drafBaru.title}</div>
                <div className="mt-2 space-y-1 text-[var(--text-muted)]">
                  <div>PJ: {drafBaru.assignee_name ?? TEKS_UI.koreksi.tanpaPj}</div>
                  <div>Tenggat: {drafBaru.due_at ? drafBaru.due_at.slice(0, 10) : '-'}</div>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-xs">
            <label className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text)]">Judul</span>
              <select
                aria-label="Pilihan judul saat gabung"
                value={pakaiJudulBaru ? 'baru' : 'lama'}
                onChange={(e) => setPakaiJudulBaru(e.target.value === 'baru')}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
              >
                <option value="lama">{TEKS_UI.koreksi.pakaiItemLama}</option>
                <option value="baru">{TEKS_UI.koreksi.pakaiTemuanBaru}</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text)]">Penanggung jawab</span>
              <select
                aria-label="Pilihan penanggung jawab saat gabung"
                value={pakaiPjBaru ? 'baru' : 'lama'}
                onChange={(e) => setPakaiPjBaru(e.target.value === 'baru')}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
              >
                <option value="lama">{TEKS_UI.koreksi.pakaiItemLama}</option>
                <option value="baru">{TEKS_UI.koreksi.pakaiTemuanBaru}</option>
              </select>
            </label>

            <label className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text)]">Tenggat</span>
              <select
                aria-label="Pilihan tenggat saat gabung"
                value={pakaiTenggatBaru ? 'baru' : 'lama'}
                onChange={(e) => setPakaiTenggatBaru(e.target.value === 'baru')}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
              >
                <option value="lama">{TEKS_UI.koreksi.pakaiItemLama}</option>
                <option value="baru">{TEKS_UI.koreksi.pakaiTemuanBaru}</option>
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onTutup}
              className="min-h-[38px] rounded-lg border border-[var(--border)] px-3.5 text-sm hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.koreksi.batalSunting}
            </button>
            <button
              type="button"
              disabled={terimaProposal.isPending}
              onClick={() => void tanganiGabung()}
              className="min-h-[38px] rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-50"
            >
              {TEKS_UI.koreksi.konfirmasiGabung}
            </button>
          </div>
        </div>
      ) : null}
    </ModalAksesibel>
  );
}
