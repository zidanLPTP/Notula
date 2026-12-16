import { TEKS_UI } from '../strings/id.js';
import { ModalAksesibel } from './ModalAksesibel.js';

export function ModalPintasan({ terbuka, onTutup }: { terbuka: boolean; onTutup: () => void }) {
  return (
    <ModalAksesibel terbuka={terbuka} onTutup={onTutup} judul={TEKS_UI.koreksi.judulPintasan}>
      <div className="space-y-2.5">
        {TEKS_UI.koreksi.pintasan.map((baris) => (
          <div
            key={baris.tombol}
            className="flex items-center justify-between gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm"
          >
            <span className="text-[var(--text)]">{baris.ket}</span>
            <kbd className="font-mono-notula rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-xs font-semibold text-[var(--text)]">
              {baris.tombol}
            </kbd>
          </div>
        ))}
      </div>
    </ModalAksesibel>
  );
}
