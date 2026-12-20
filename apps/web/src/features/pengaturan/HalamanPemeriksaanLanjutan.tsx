import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useStatistikKuota } from '../../hooks/usePemeriksaanLanjutan.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { hapusCacheModelAudio } from '../../lib/cache-model-audio.js';
import { TEKS_UI } from '../../strings/id.js';
import { KartuModelAktif } from './KartuModelAktif.js';

export function HalamanPemeriksaanLanjutan() {
  const lokasi = useLocation();
  const isTabKuota = lokasi.pathname === '/settings/usage';
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: usage } = useStatistikKuota();
  const [statusCacheSuara, setStatusCacheSuara] = useState<string | null>(null);

  return (
    <KerangkaSidebar daftarProyek={daftarProyek}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <h1 className="text-2xl font-semibold text-[var(--text)]">{TEKS_UI.pengaturan.judul}</h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.pengaturan.subjudul}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              to="/settings/general"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {TEKS_UI.pengaturan.tabUmum}
            </Link>
            <Link
              to="/settings/processing"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                !isTabKuota
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
              }`}
            >
              {TEKS_UI.pemeriksaan.tabPemeriksaan}
            </Link>
            <Link
              to="/settings/usage"
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isTabKuota
                  ? 'bg-[var(--surface-active)] text-[var(--text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]'
              }`}
            >
              {TEKS_UI.pemeriksaan.tabKuota}
            </Link>
            <Link
              to="/settings/privacy"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              {TEKS_UI.privasiAkun.tabPrivasi}
            </Link>
          </div>
        </header>

        {!isTabKuota ? (
          <div className="space-y-6">
            <KartuModelAktif />

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  {TEKS_UI.pemeriksaan.judulCacheSuara}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {TEKS_UI.pemeriksaan.ketCacheSuara}
                </p>
                {statusCacheSuara ? (
                  <p role="status" className="text-xs text-[var(--success)]">
                    {statusCacheSuara}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => {
                  void hapusCacheModelAudio().then(() => {
                    setStatusCacheSuara(TEKS_UI.pemeriksaan.cacheSuaraTerhapus);
                  });
                }}
                className="inline-flex min-h-[38px] shrink-0 items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
              >
                {TEKS_UI.pemeriksaan.tombolBersihkanCacheSuara}
              </button>
            </section>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                {TEKS_UI.pemeriksaan.kuotaJudul}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {TEKS_UI.pemeriksaan.kuotaSubjudul}
              </p>
            </div>

            {usage?.budget_reached ? (
              <p
                role="status"
                className="rounded-lg border border-[var(--warning)] bg-[var(--warning-soft)] px-3 py-2 text-sm text-[var(--warning)]"
              >
                {TEKS_UI.pemeriksaan.kuotaTercapaiPesan}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                <p className="text-xs text-[var(--text-muted)]">
                  {TEKS_UI.pemeriksaan.kartuPanggilan}
                </p>
                <p className="font-mono-notula mt-1 text-2xl font-semibold text-[var(--text)]">
                  {usage?.calls ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                <p className="text-xs text-[var(--text-muted)]">{TEKS_UI.pemeriksaan.kartuBiaya}</p>
                <p className="font-mono-notula mt-1 text-2xl font-semibold text-[var(--text)]">
                  ${(usage?.cost_est_usd ?? 0).toFixed(4)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {(usage?.monthly_budget_usd ?? 5) === 0
                    ? TEKS_UI.pemeriksaan.tanpaBatasBiaya
                    : `Batas: $${usage?.monthly_budget_usd ?? 5}`}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                <p className="text-xs text-[var(--text-muted)]">
                  {TEKS_UI.pemeriksaan.kartuRasioCache}
                </p>
                <p className="font-mono-notula mt-1 text-2xl font-semibold text-[var(--text)]">
                  {Math.round((usage?.cache_hit_ratio ?? 0) * 100)}%
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </KerangkaSidebar>
  );
}
