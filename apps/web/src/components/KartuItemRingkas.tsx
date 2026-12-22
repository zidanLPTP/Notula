import type { ReactNode } from 'react';
import type { ItemKind } from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';
import { IkonJenisItem } from './ikon/IkonNotula.js';

export interface KartuItemRingkasProps {
  displayCode: string;
  kind: ItemKind;
  title: string;
  assigneeName?: string | null;
  dueAt?: string | null;
  terlambat: boolean;
  onBuka: () => void;
  draggable?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  style?: React.CSSProperties;
  classNameTambahan?: string;
  footer?: ReactNode;
}

/**
 * Kartu ringkas item papan tugas dan halaman tamu berbagi.
 * Memakai stretched button di lapisan belakang agar seluruh area kartu dapat diklik
 * tanpa menumpuk role interaktif pada elemen <article>.
 */
export function KartuItemRingkas({
  displayCode,
  kind,
  title,
  assigneeName,
  dueAt,
  terlambat,
  onBuka,
  draggable,
  onDragStart,
  onDragEnd,
  style,
  classNameTambahan = '',
  footer,
}: Readonly<KartuItemRingkasProps>) {
  return (
    <article
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      style={style}
      className={`relative flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] transition-[border-color,opacity] duration-150 hover:border-[var(--border-strong)] ${classNameTambahan}`}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Buka rincian ${displayCode}`}
        onClick={onBuka}
        className="absolute inset-0 cursor-pointer border-0 bg-transparent p-0"
      />
      <div className="pointer-events-none relative z-10 flex flex-1 flex-col p-4 pb-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-notula text-xs text-[var(--text-muted)]">{displayCode}</span>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {terlambat ? (
              <span className="rounded bg-[var(--danger-soft)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--danger)]">
                {TEKS_UI.papan.chipTerlambat}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <IkonJenisItem jenis={kind} size={14} className="text-[var(--text-muted)]" />
              <span>{TEKS_UI.papan.jenisItem[kind]}</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onBuka();
          }}
          className="pointer-events-auto mt-2.5 block w-full text-left text-sm leading-relaxed font-medium text-[var(--text)] hover:underline"
        >
          {title}
        </button>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-[var(--text-muted)]">
          <span>{assigneeName ?? TEKS_UI.papan.chipTanpaPj}</span>
          {dueAt ? <span className="font-mono-notula">{dueAt.slice(0, 10)}</span> : null}
        </div>
      </div>

      {footer ? (
        <div className="relative z-10 mt-auto grid grid-cols-2 divide-x divide-[var(--border)] border-t border-[var(--border)]">
          {footer}
        </div>
      ) : null}
    </article>
  );
}
