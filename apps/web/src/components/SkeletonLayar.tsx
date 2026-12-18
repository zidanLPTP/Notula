export function SkeletonLayar() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat halaman"
      className="mx-auto max-w-5xl space-y-5 px-4 py-10 sm:px-6"
    >
      <div className="notula-skeleton-kilau h-7 w-52 rounded-lg bg-[var(--surface-hover)]" />
      <div className="notula-skeleton-kilau h-4 w-80 max-w-full rounded bg-[var(--surface-2)]" />
      <SkeletonPapanTugas />
    </div>
  );
}

export function SkeletonMejaKoreksi() {
  return (
    <div aria-busy="true" aria-label="Memuat meja koreksi" className="grid gap-5 lg:grid-cols-12">
      <div className="notula-skeleton-kilau space-y-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-6">
        <div className="h-5 w-44 rounded bg-[var(--surface-hover)]" />
        <div className="h-12 rounded-lg bg-[var(--surface-2)]" />
        <div className="h-12 rounded-lg bg-[var(--surface-2)]" />
        <div className="h-12 rounded-lg bg-[var(--surface-2)]" />
      </div>
      <div className="notula-skeleton-kilau space-y-3 lg:col-span-6">
        <div className="h-28 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" />
        <div className="h-28 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4" />
      </div>
    </div>
  );
}

export function SkeletonPapanTugas() {
  return (
    <div aria-busy="true" aria-label="Memuat papan tugas" className="grid gap-4 md:grid-cols-3">
      {[0, 1, 2].map((kol) => (
        <div
          key={kol}
          className="notula-skeleton-kilau space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3"
        >
          <div className="h-5 w-32 rounded bg-[var(--surface-hover)]" />
          <div className="h-24 rounded-lg border border-[var(--border)] bg-[var(--surface)]" />
          <div className="h-24 rounded-lg border border-[var(--border)] bg-[var(--surface)]" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDaftarTabel() {
  return (
    <div
      aria-busy="true"
      aria-label="Memuat daftar item"
      className="notula-skeleton-kilau space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <div className="h-7 rounded bg-[var(--surface-2)]" />
      <div className="h-10 rounded bg-[var(--surface-2)]" />
      <div className="h-10 rounded bg-[var(--surface-2)]" />
      <div className="h-10 rounded bg-[var(--surface-2)]" />
    </div>
  );
}
