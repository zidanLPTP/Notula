import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@phosphor-icons/react';

export function ModalAksesibel({
  terbuka,
  judul,
  onTutup,
  children,
}: {
  terbuka: boolean;
  judul: string;
  onTutup: () => void;
  children: ReactNode;
}) {
  const kotakRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!terbuka) return;
    kotakRef.current?.focus();
    const tanganiTombol = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTutup();
    };
    window.addEventListener('keydown', tanganiTombol);
    return () => window.removeEventListener('keydown', tanganiTombol);
  }, [terbuka, onTutup]);

  if (!terbuka) return null;

  return createPortal(
    <div className="notula-backdrop-masuk fixed inset-0 z-50 flex items-center justify-center bg-[var(--surface-contrast)]/45 p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup dialog"
        onClick={onTutup}
        className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
      />
      <dialog
        ref={kotakRef}
        open
        aria-labelledby="modal-judul"
        tabIndex={-1}
        className="notula-modal-masuk relative z-10 m-0 w-full max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-lg"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] pb-3">
          <h2 id="modal-judul" className="text-lg font-semibold text-[var(--text)]">
            {judul}
          </h2>
          <button
            type="button"
            onClick={onTutup}
            aria-label="Tutup jendela"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </dialog>
    </div>,
    document.body,
  );
}
