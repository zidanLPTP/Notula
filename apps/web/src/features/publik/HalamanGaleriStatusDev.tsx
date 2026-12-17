import { MerekNotula } from '../../components/MerekNotula.js';
import { TombolTema } from '../../components/TombolTema.js';
import {
  ResponStatus,
  type KodeResponStatus,
} from '../../components/ilustrasi/ResponStatus.js';
import { TEKS_UI } from '../../strings/id.js';

const DAFTAR_STATUS: KodeResponStatus[] = [
  '404',
  '401',
  '403',
  '400',
  '409',
  '413',
  '422',
  '429',
  '500',
  '502',
  '503',
  '504',
  'offline',
  'kosong_proyek',
  'kosong_tugas',
  'selesai_koreksi',
  'kosong_cari',
  'sumber_terhapus',
];

export function HalamanGaleriStatusDev() {
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <MerekNotula />
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono-notula text-[11px] text-[var(--text-muted)]">
              DEV · GALERI STATUS ({DAFTAR_STATUS.length})
            </span>
          </div>
          <TombolTema />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="grid gap-6 md:grid-cols-2">
          {DAFTAR_STATUS.map((kode) => {
            const labelAksi = TEKS_UI.responStatus[kode].aksi;
            return (
              <section key={kode} className="flex flex-col gap-2">
                <span className="font-mono-notula text-xs text-[var(--text-muted)]">
                  status=&quot;{kode}&quot;
                </span>
                <ResponStatus status={kode}>
                  {labelAksi ? (
                    <button
                      type="button"
                      className="inline-flex min-h-[38px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
                    >
                      {labelAksi}
                    </button>
                  ) : null}
                </ResponStatus>
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
