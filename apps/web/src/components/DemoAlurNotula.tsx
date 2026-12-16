import { useRef, useState } from 'react';
import { TEKS_UI } from '../strings/id.js';

export function DemoAlurNotula() {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [babakAktif, setBabakAktif] = useState(0);

  const pilihBabak = (indeks: number) => {
    setBabakAktif(indeks);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'notula-demo-babak', babak: indeks },
      window.location.origin,
    );
  };

  return (
    <div className="mx-auto max-w-5xl">
      <div className="text-center">
        <h2 className="font-display text-2xl font-medium tracking-tight text-[var(--text)] sm:text-3xl">
          {TEKS_UI.publik.demoJudul}
        </h2>
        <p className="mx-auto mt-2.5 max-w-[56ch] text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
          {TEKS_UI.publik.demoSubjudul}
        </p>

        <div
          role="tablist"
          aria-label="Langkah alur penggunaan Notula"
          className="mt-6 inline-flex flex-wrap justify-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-sm"
        >
          {TEKS_UI.publik.demoBabak.map((babak, indeks) => {
            const aktif = babakAktif === indeks;
            return (
              <button
                key={babak.kode}
                type="button"
                role="tab"
                aria-selected={aktif}
                onClick={() => pilihBabak(indeks)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:text-sm ${
                  aktif
                    ? 'bg-[var(--action)] text-[var(--action-contrast)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
                }`}
              >
                <span className="font-mono-notula text-[11px] opacity-80">{babak.kode}</span>
                <span>{babak.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 overflow-visible">
        <iframe
          ref={iframeRef}
          src="/demo-alur.html?mode=bersih"
          title="Simulasi interaktif alur penggunaan Notula"
          className="aspect-video w-full border-0 bg-transparent"
          loading="lazy"
        />
      </div>
    </div>
  );
}
