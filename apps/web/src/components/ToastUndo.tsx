import { useEffect } from 'react';
import { X } from '@phosphor-icons/react';

export interface DataToast {
  id: number;
  pesan: string;
  jenis?: 'info' | 'galat';
  aksiUrungkan?: () => void;
  labelAksi?: string;
}

export function ToastUndo({ toast, onTutup }: { toast: DataToast | null; onTutup: () => void }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onTutup();
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast, onTutup]);

  if (!toast) return null;

  const isGalat = toast.jenis === 'galat';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg transition-opacity duration-150 ${
        isGalat
          ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
          : 'border-[var(--border-strong)] bg-[var(--surface-contrast)] text-[var(--ink-contrast)]'
      }`}
    >
      <span className="flex-1">{toast.pesan}</span>
      {toast.aksiUrungkan ? (
        <button
          type="button"
          onClick={() => {
            toast.aksiUrungkan?.();
            onTutup();
          }}
          className="rounded-md border border-current px-2.5 py-1 text-xs font-semibold hover:opacity-80"
        >
          {toast.labelAksi ?? 'Urungkan'}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onTutup}
        aria-label="Tutup pemberitahuan"
        className="rounded p-1 hover:opacity-75"
      >
        <X size={15} />
      </button>
    </div>
  );
}
