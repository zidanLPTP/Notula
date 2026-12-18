import { useEffect, useRef, useState } from 'react';
import { CheckCircle, WarningCircle, X } from '@phosphor-icons/react';

export const DURASI_TOAST_MS = 5000;

export interface DataToast {
  id: number;
  pesan: string;
  jenis?: 'info' | 'galat';
  aksiUrungkan?: () => void;
  labelAksi?: string;
}

export function ToastUndo({ toast, onTutup }: { toast: DataToast | null; onTutup: () => void }) {
  const [dijeda, setDijeda] = useState(false);
  const sisaMsRef = useRef(DURASI_TOAST_MS);
  const mulaiAtRef = useRef(Date.now());
  const toastIdAktif = toast?.id ?? null;

  useEffect(() => {
    if (toastIdAktif === null) return;
    sisaMsRef.current = DURASI_TOAST_MS;
    mulaiAtRef.current = Date.now();
    setDijeda(false);
  }, [toastIdAktif]);

  useEffect(() => {
    if (!toast || dijeda) return undefined;
    mulaiAtRef.current = Date.now();
    const timer = setTimeout(() => {
      onTutup();
    }, Math.max(0, sisaMsRef.current));
    return () => {
      clearTimeout(timer);
      const terpakai = Date.now() - mulaiAtRef.current;
      sisaMsRef.current = Math.max(0, sisaMsRef.current - terpakai);
    };
  }, [toast, dijeda, onTutup]);

  if (!toast) return null;

  const isGalat = toast.jenis === 'galat';

  return (
    <div
      key={toast.id}
      role="status"
      aria-live="polite"
      onMouseEnter={() => setDijeda(true)}
      onMouseLeave={() => setDijeda(false)}
      onFocus={() => setDijeda(true)}
      onBlur={() => setDijeda(false)}
      className={`notula-toast-masuk fixed right-5 bottom-5 z-50 flex max-w-md flex-col overflow-hidden rounded-xl border shadow-lg transition-[transform,opacity] duration-150 ${
        isGalat
          ? 'border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]'
          : 'border-[var(--border-strong)] bg-[var(--surface-contrast)] text-[var(--ink-contrast)]'
      }`}
    >
      <div className="flex items-center gap-3 px-4 py-3 text-sm">
        {isGalat ? (
          <WarningCircle size={18} weight="fill" className="shrink-0" aria-hidden="true" />
        ) : (
          <CheckCircle size={18} weight="fill" className="shrink-0" aria-hidden="true" />
        )}
        <span className="flex-1">{toast.pesan}</span>
        {toast.aksiUrungkan ? (
          <button
            type="button"
            onClick={() => {
              toast.aksiUrungkan?.();
              onTutup();
            }}
            className="rounded-md border border-current px-2.5 py-1 text-xs font-semibold transition-[transform,opacity] duration-150 hover:opacity-80 active:scale-[0.98]"
          >
            {toast.labelAksi ?? 'Urungkan'}
          </button>
        ) : null}
        <button
          type="button"
          onClick={onTutup}
          aria-label="Tutup pemberitahuan"
          className="rounded p-1 transition-[transform,opacity] duration-150 hover:opacity-75 active:scale-[0.98]"
        >
          <X size={15} />
        </button>
      </div>
      <div
        aria-hidden="true"
        className="notula-toast-progres h-[2px] w-full bg-current opacity-40"
        style={{
          animationDuration: `${DURASI_TOAST_MS}ms`,
          animationPlayState: dijeda ? 'paused' : 'running',
        }}
      />
    </div>
  );
}
