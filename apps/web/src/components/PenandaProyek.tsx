import type { WarnaProyek } from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';

const VAR_WARNA_PROYEK: Record<WarnaProyek, { fg: string; soft: string }> = {
  batu: { fg: 'var(--proj-batu)', soft: 'var(--proj-batu-soft)' },
  laut: { fg: 'var(--proj-laut)', soft: 'var(--proj-laut-soft)' },
  toska: { fg: 'var(--proj-toska)', soft: 'var(--proj-toska-soft)' },
  nila: { fg: 'var(--proj-nila)', soft: 'var(--proj-nila-soft)' },
  beri: { fg: 'var(--proj-beri)', soft: 'var(--proj-beri-soft)' },
  kayu: { fg: 'var(--proj-kayu)', soft: 'var(--proj-kayu-soft)' },
};

export function PenandaProyek({
  warna,
  tampilkanLabel = false,
}: {
  warna: WarnaProyek;
  tampilkanLabel?: boolean;
}) {
  const token = VAR_WARNA_PROYEK[warna];
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: token.fg }}
      />
      {tampilkanLabel ? (
        <span
          className="rounded px-2 py-0.5 text-xs font-medium"
          style={{ backgroundColor: token.soft, color: token.fg }}
        >
          {TEKS_UI.warnaLabel[warna]}
        </span>
      ) : null}
    </span>
  );
}
