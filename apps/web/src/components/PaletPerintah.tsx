import { useEffect, useState } from 'react';
import { MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import type { ProyekDto } from '@notula/shared';
import { useCariGlobal } from '../hooks/useKalenderDanCari.js';
import { TEKS_UI } from '../strings/id.js';
import { ModalAksesibel } from './ModalAksesibel.js';
import { PenandaProyek } from './PenandaProyek.js';

export function PaletPerintah({
  terbuka,
  onTutup,
  daftarProyek,
  onBuatProyek,
}: {
  terbuka: boolean;
  onTutup: () => void;
  daftarProyek: ProyekDto[];
  onBuatProyek?: () => void;
}) {
  const navigasi = useNavigate();
  const [kataMentah, setKataMentah] = useState('');
  const [kataDebounced, setKataDebounced] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setKataDebounced(kataMentah.trim()), 250);
    return () => clearTimeout(timer);
  }, [kataMentah]);

  useEffect(() => {
    if (!terbuka) {
      setKataMentah('');
      setKataDebounced('');
    }
  }, [terbuka]);

  const { data: hasil, isFetching } = useCariGlobal(kataDebounced);

  return (
    <ModalAksesibel terbuka={terbuka} onTutup={onTutup} judul="Pencarian cepat">
      <div className="space-y-4">
        <div className="relative">
          <MagnifyingGlass
            size={16}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-muted)]"
          />
          <input
            type="search"
            autoFocus
            value={kataMentah}
            onChange={(e) => setKataMentah(e.target.value)}
            placeholder={TEKS_UI.perhatian.cariGlobalPlaceholder}
            aria-label={TEKS_UI.perhatian.cariGlobalPlaceholder}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] py-2.5 pr-3 pl-9 text-sm text-[var(--text)]"
          />
        </div>

        {kataDebounced.length >= 2 ? (
          <div className="max-h-72 space-y-4 overflow-y-auto">
            {isFetching ? (
              <p className="text-xs text-[var(--text-muted)]">{TEKS_UI.sedangMemuat}</p>
            ) : null}

            {hasil && hasil.items.length > 0 ? (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  {TEKS_UI.perhatian.hasilItem}
                </p>
                <div className="space-y-1">
                  {hasil.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onTutup();
                        void navigasi(`/projects/${item.project_id}/board`);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-left text-xs hover:bg-[var(--surface-hover)]"
                    >
                      <span className="truncate font-medium text-[var(--text)]">
                        <strong className="font-mono-notula mr-2 text-[var(--text-muted)]">
                          {item.display_code}
                        </strong>
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[var(--text-muted)]">{item.project_name}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {hasil && hasil.segments.length > 0 ? (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[var(--text-muted)]">
                  {TEKS_UI.perhatian.hasilSegmen}
                </p>
                <div className="space-y-1">
                  {hasil.segments.map((seg) => (
                    <button
                      key={seg.segment_id}
                      type="button"
                      onClick={() => {
                        onTutup();
                        void navigasi(`/projects/${seg.project_id}/sources/${seg.source_id}`);
                      }}
                      className="block w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-left text-xs hover:bg-[var(--surface-hover)]"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>
                          {seg.project_name} · {seg.source_title}
                        </span>
                        <span className="font-mono-notula">
                          #{String(seg.idx).padStart(3, '0')}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[var(--text)]">{seg.text}</p>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {hasil && hasil.items.length === 0 && hasil.segments.length === 0 ? (
              <p className="py-4 text-center text-xs text-[var(--text-muted)]">
                Tidak ada hasil yang cocok untuk "{kataDebounced}".
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[var(--text-muted)]">
                {TEKS_UI.perhatian.lompatProyek}
              </p>
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {daftarProyek.map((proyek) => (
                  <button
                    key={proyek.id}
                    type="button"
                    onClick={() => {
                      onTutup();
                      void navigasi(`/projects/${proyek.id}`);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[var(--text)] hover:bg-[var(--surface-hover)]"
                  >
                    <PenandaProyek warna={proyek.color} />
                    <span className="truncate">{proyek.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {onBuatProyek ? (
              <button
                type="button"
                onClick={() => {
                  onTutup();
                  onBuatProyek();
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
              >
                <Plus size={15} />
                <span>{TEKS_UI.beranda.menuProyekBaru.replace('+ ', '')}</span>
              </button>
            ) : null}
          </div>
        )}
      </div>
    </ModalAksesibel>
  );
}
