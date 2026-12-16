import type { ItemDto } from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';

export interface StateFilterCepat {
  tanpaPj: boolean;
  terlambat: boolean;
  mingguIni: boolean;
}

export function saringItemCepat(daftar: ItemDto[], filter: StateFilterCepat): ItemDto[] {
  const sekarang = new Date();
  const sekarangIso = sekarang.toISOString();
  const hariKe = (sekarang.getDay() + 6) % 7; // Senin = 0 .. Minggu = 6
  const awalMinggu = new Date(sekarang);
  awalMinggu.setHours(0, 0, 0, 0);
  awalMinggu.setDate(sekarang.getDate() - hariKe);
  const akhirMinggu = new Date(awalMinggu);
  akhirMinggu.setDate(awalMinggu.getDate() + 7);

  return daftar.filter((item) => {
    if (filter.tanpaPj && item.assignee_person_id) return false;
    if (filter.terlambat) {
      if (!item.due_at || item.due_at >= sekarangIso || item.work_state === 'done') return false;
    }
    if (filter.mingguIni) {
      if (!item.due_at) return false;
      const tgl = new Date(item.due_at);
      if (Number.isNaN(tgl.getTime()) || tgl < awalMinggu || tgl >= akhirMinggu) return false;
    }
    return true;
  });
}

export function PilFilterCepatItem({
  filter,
  onUbah,
}: {
  filter: StateFilterCepat;
  onUbah: (berikut: StateFilterCepat) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        aria-pressed={filter.terlambat}
        onClick={() => onUbah({ ...filter, terlambat: !filter.terlambat })}
        className={`min-h-[36px] rounded-full border px-3 text-xs font-medium ${
          filter.terlambat
            ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
        }`}
      >
        {TEKS_UI.papan.chipTerlambat}
      </button>

      <button
        type="button"
        aria-pressed={filter.mingguIni}
        onClick={() => onUbah({ ...filter, mingguIni: !filter.mingguIni })}
        className={`min-h-[36px] rounded-full border px-3 text-xs font-medium ${
          filter.mingguIni
            ? 'border-[var(--border-strong)] bg-[var(--action)] text-[var(--action-contrast)]'
            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
        }`}
      >
        {TEKS_UI.papan.chipMingguIni}
      </button>

      <button
        type="button"
        aria-pressed={filter.tanpaPj}
        onClick={() => onUbah({ ...filter, tanpaPj: !filter.tanpaPj })}
        className={`min-h-[36px] rounded-full border px-3 text-xs font-medium ${
          filter.tanpaPj
            ? 'border-[var(--border-strong)] bg-[var(--action)] text-[var(--action-contrast)]'
            : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-hover)]'
        }`}
      >
        {TEKS_UI.papan.chipTanpaPj}
      </button>
    </div>
  );
}
