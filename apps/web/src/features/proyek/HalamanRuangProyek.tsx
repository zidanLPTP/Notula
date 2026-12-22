import { useState } from 'react';
import { ArrowRight, FileAudio, FileText, Plus, ShareNetwork } from '@phosphor-icons/react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { KategoriProyek } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { ModalBagikan } from '../../components/ModalBagikan.js';
import { PenandaProyek } from '../../components/PenandaProyek.js';
import { useArsipkanProyek, useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { useDaftarSumber } from '../../hooks/useSumber.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanRuangProyek() {
  const { id } = useParams();
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek, isLoading, isError } = useDetailProyek(id);
  const { data: daftarSumber = [], isLoading: memuatSumber } = useDaftarSumber(id);
  const arsipkanProyek = useArsipkanProyek();
  const [bagikanBuka, setBagikanBuka] = useState(false);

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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setBagikanBuka(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              <ShareNetwork size={16} />
              <span>{TEKS_UI.berbagi.tombolBagikan}</span>
            </button>
            <Link
              to={`/projects/${proyek.id}/sources/new`}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              <Plus size={16} />
              <span>{TEKS_UI.ruangProyek.tambahSumber.replace('+ ', '')}</span>
            </Link>

            <button
              type="button"
              onClick={async () => {
                await arsipkanProyek.mutateAsync(proyek.id);
                void navigasi('/dashboard', { replace: true });
              }}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
            >
              {TEKS_UI.beranda.arsipkan}
            </button>
          </div>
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

        <section aria-labelledby="judul-daftar-sumber" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="judul-daftar-sumber" className="text-base font-semibold text-[var(--text)]">
              {TEKS_UI.ruangProyek.daftarSumberJudul}
            </h2>
          </div>

          {memuatSumber ? (
            <div className="h-28 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
          ) : daftarSumber.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
              <AnimasiLottie
                jenis="catatan"
                label={TEKS_UI.ruangProyek.sumberKosongJudul}
                ukuran={80}
              />
              <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                {TEKS_UI.ruangProyek.sumberKosongJudul}
              </h3>
              <p className="mx-auto mt-2 max-w-[54ch] text-sm leading-relaxed text-[var(--text-muted)]">
                {TEKS_UI.ruangProyek.sumberKosongIsi}
              </p>
              <Link
                to={`/projects/${proyek.id}/sources/new`}
                className="mt-5 inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                <Plus size={16} />
                <span>{TEKS_UI.ruangProyek.tambahSumber.replace('+ ', '')}</span>
              </Link>
            </div>
          ) : (
            <div className="grid gap-3">
              {daftarSumber.map((sumber) => (
                <Link
                  key={sumber.id}
                  to={`/projects/${proyek.id}/sources/${sumber.id}`}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:bg-[var(--surface-hover)]"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 rounded-lg bg-[var(--surface-2)] p-2 text-[var(--text)]">
                      {sumber.type === 'audio' ? <FileAudio size={18} /> : <FileText size={18} />}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold text-[var(--text)]">
                        {sumber.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                        <span>
                          {sumber.type === 'audio'
                            ? TEKS_UI.ruangProyek.jenisAudio
                            : TEKS_UI.ruangProyek.jenisTeks}
                        </span>
                        <span>·</span>
                        <span>{TEKS_UI.sumber.labelFormat[sumber.meta.detected_format]}</span>
                        <span>·</span>
                        <span className="font-mono-notula">
                          {sumber.segment_count ?? 0} {TEKS_UI.ruangProyek.jumlahBarisSatuan}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--text)]">
                    <span>{TEKS_UI.ruangProyek.bukaDetailSumber}</span>
                    <ArrowRight size={14} />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
      <ModalBagikan
        terbuka={bagikanBuka}
        onTutup={() => setBagikanBuka(false)}
        targetType="project"
        targetId={proyek.id}
        judulTarget={proyek.name}
      />
    </KerangkaSidebar>
  );
}
