import { useState } from 'react';
import { Archive, ArrowRight, Plus } from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import type { KategoriProyek, MasukanBuatProyek } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { FormProyekRingkas } from '../../components/FormProyekRingkas.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { ModalAksesibel } from '../../components/ModalAksesibel.js';
import { PenandaProyek } from '../../components/PenandaProyek.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useArsipkanProyek, useBuatProyek, useDaftarProyek } from '../../hooks/useProyek.js';
import { useKeluar, useSesi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanBeranda() {
  const navigasi = useNavigate();
  const { data: profil } = useSesi();
  const { data: daftarProyek = [], isLoading } = useDaftarProyek(Boolean(profil));
  const buatProyek = useBuatProyek();
  const arsipkanProyek = useArsipkanProyek();
  const keluarMutation = useKeluar();
  const [modalBuka, setModalBuka] = useState(false);

  const tanganiBuatProyek = async (masukan: MasukanBuatProyek) => {
    const baru = await buatProyek.mutateAsync(masukan);
    setModalBuka(false);
    navigasi(`/projects/${baru.id}`);
  };

  const pesanGalat =
    buatProyek.error instanceof GalatApi
      ? buatProyek.error.message
      : buatProyek.error
        ? 'Gagal menyimpan proyek.'
        : null;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <div className="h-8 w-48 rounded-lg bg-[var(--surface-hover)]" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="h-36 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
          <div className="h-36 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
        </div>
      </div>
    );
  }

  // Progressive Onboarding saat belum punya proyek sama sekali.
  if (daftarProyek.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <header className="border-b border-[var(--border)]">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
            <span className="font-display text-xl font-semibold">{TEKS_UI.merek}</span>
            <div className="flex items-center gap-2">
              <TombolTema />
              <button
                type="button"
                onClick={async () => {
                  await keluarMutation.mutateAsync();
                  navigasi('/login', { replace: true });
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-3 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
              >
                {TEKS_UI.beranda.tombolKeluar}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-7">
            <AnimasiLottie jenis="catatan" label={TEKS_UI.onboarding.judul} ukuran={80} />
            <h1 className="mt-4 text-center font-display text-2xl font-semibold">
              {TEKS_UI.onboarding.judul}
            </h1>
            <p className="mt-2 text-center text-sm text-[var(--text-muted)]">
              {TEKS_UI.onboarding.subjudul}
            </p>

            <div className="mt-6">
              <FormProyekRingkas
                sedangMengirim={buatProyek.isPending}
                pesanGalat={pesanGalat}
                onSimpan={tanganiBuatProyek}
              />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} onBuatProyek={() => setModalBuka(true)}>
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.beranda.sapaan} {profil?.user.name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.beranda.subSapaan}</p>
          </div>

          <button
            type="button"
            onClick={() => setModalBuka(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
          >
            <Plus size={16} />
            <span>{TEKS_UI.beranda.menuProyekBaru.replace('+ ', '')}</span>
          </button>
        </div>

        <section className="mt-6">
          <h2 className="text-sm font-medium text-[var(--text-muted)]">
            {TEKS_UI.beranda.daftarProyekJudul}
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {daftarProyek.map((proyek) => (
              <article
                key={proyek.id}
                className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <PenandaProyek warna={proyek.color} tampilkanLabel />
                    <span className="text-xs text-[var(--text-muted)]">
                      {TEKS_UI.kategoriLabel[proyek.category as KategoriProyek] ?? proyek.category}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[var(--text)]">{proyek.name}</h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                    {proyek.focus_summary}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                  <Link
                    to={`/projects/${proyek.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text)] hover:underline"
                  >
                    <span>{TEKS_UI.beranda.bukaProyek}</span>
                    <ArrowRight size={14} />
                  </Link>

                  <button
                    type="button"
                    onClick={() => void arsipkanProyek.mutateAsync(proyek.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                  >
                    <Archive size={14} />
                    <span>{TEKS_UI.beranda.arsipkan}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>

      <ModalAksesibel
        terbuka={modalBuka}
        judul={TEKS_UI.beranda.modalTambahJudul}
        onTutup={() => setModalBuka(false)}
      >
        <FormProyekRingkas
          sedangMengirim={buatProyek.isPending}
          pesanGalat={pesanGalat}
          onSimpan={tanganiBuatProyek}
          aksiSekunder={
            <button
              type="button"
              onClick={() => setModalBuka(false)}
              className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.beranda.modalBatal}
            </button>
          }
        />
      </ModalAksesibel>
    </KerangkaSidebar>
  );
}
