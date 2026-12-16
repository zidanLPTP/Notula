import { useNavigate, useParams } from 'react-router-dom';
import type { KategoriProyek } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { PenandaProyek } from '../../components/PenandaProyek.js';
import { useArsipkanProyek, useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanRuangProyek() {
  const { id } = useParams();
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek, isLoading, isError } = useDetailProyek(id);
  const arsipkanProyek = useArsipkanProyek();

  if (isLoading) {
    return (
      <KerangkaSidebar daftarProyek={daftarProyek}>
        <div className="h-40 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
      </KerangkaSidebar>
    );
  }

  if (isError || !proyek) {
    return (
      <KerangkaSidebar daftarProyek={daftarProyek}>
        <div className="max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h1 className="text-lg font-semibold">{TEKS_UI.galat.notFoundJudul}</h1>
          <button
            type="button"
            onClick={() => navigasi('/dashboard')}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
          >
            {TEKS_UI.beranda.menuBeranda}
          </button>
        </div>
      </KerangkaSidebar>
    );
  }

  const rentang =
    proyek.start_date || proyek.end_date
      ? `${proyek.start_date ?? '…'} – ${proyek.end_date ?? '…'}`
      : TEKS_UI.ruangProyek.belumDiatur;

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <PenandaProyek warna={proyek.color} tampilkanLabel />
            <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">{proyek.name}</h1>
            <p className="mt-1.5 max-w-[65ch] text-sm text-[var(--text-muted)]">
              {proyek.focus_summary}
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              await arsipkanProyek.mutateAsync(proyek.id);
              navigasi('/dashboard', { replace: true });
            }}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
          >
            {TEKS_UI.beranda.arsipkan}
          </button>
        </header>

        <dl className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.ruangProyek.jenisLabel}
            </dt>
            <dd className="mt-1 text-sm font-medium">
              {TEKS_UI.kategoriLabel[proyek.category as KategoriProyek] ?? proyek.category}
            </dd>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.ruangProyek.rentangLabel}
            </dt>
            <dd className="font-mono-notula mt-1 text-sm font-medium">{rentang}</dd>
          </div>
        </dl>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <AnimasiLottie jenis="catatan" label={TEKS_UI.ruangProyek.kotakAwalJudul} ukuran={80} />
          <h2 className="mt-3 text-base font-semibold text-[var(--text)]">
            {TEKS_UI.ruangProyek.kotakAwalJudul}
          </h2>
          <p className="mx-auto mt-2 max-w-[54ch] text-sm leading-relaxed text-[var(--text-muted)]">
            {TEKS_UI.ruangProyek.kotakAwalIsi}
          </p>
        </section>
      </div>
    </KerangkaSidebar>
  );
}
