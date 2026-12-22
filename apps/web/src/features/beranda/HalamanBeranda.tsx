import { useCallback, useState } from 'react';
import {
  Archive,
  ArrowCounterClockwise,
  ArrowRight,
  CaretDown,
  CaretRight,
  MagnifyingGlass,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import { Link, useNavigate } from 'react-router-dom';
import type { KategoriProyek, MasukanBuatProyek } from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import { FormProyekRingkas } from '../../components/FormProyekRingkas.js';
import { GridKalender } from '../../components/GridKalender.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { MerekNotula } from '../../components/MerekNotula.js';
import { ModalAksesibel } from '../../components/ModalAksesibel.js';
import { PenandaProyek } from '../../components/PenandaProyek.js';
import { SidePeekItem } from '../../components/SidePeekItem.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { TombolTema } from '../../components/TombolTema.js';
import { useDaftarItem } from '../../hooks/useItem.js';
import { useKalender, usePrefetchProyek } from '../../hooks/useKalenderDanCari.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import {
  useArsipkanProyek,
  useBuatProyek,
  useDaftarProyek,
  useDaftarProyekArsip,
  useHapusProyekPermanen,
  usePulihkanProyek,
} from '../../hooks/useProyek.js';
import { useKeluar, useSesi } from '../../hooks/useSesi.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanBeranda() {
  const navigasi = useNavigate();
  const { data: profil } = useSesi();
  const { data: daftarProyek = [], isLoading } = useDaftarProyek(Boolean(profil));
  const { data: daftarArsip = [], isLoading: memuatArsip } = useDaftarProyekArsip(Boolean(profil));
  const { data: eventsKalender = [] } = useKalender({});
  const { data: semuaDraf = [] } = useDaftarItem({ review_state: 'draft' });
  const prefetchProyek = usePrefetchProyek();
  const buatProyek = useBuatProyek();
  const arsipkanProyek = useArsipkanProyek();
  const pulihkanProyek = usePulihkanProyek();
  const hapusPermanen = useHapusProyekPermanen();
  const keluarMutation = useKeluar();
  const [modalBuka, setModalBuka] = useState(false);
  const [arsipTerbuka, setArsipTerbuka] = useState(false);
  const [proyekHapusId, setProyekHapusId] = useState<string | null>(null);
  const [itemTerbukaId, setItemTerbukaId] = useState<string | null>(null);
  const [toast, setToast] = useState<DataToast | null>(null);

  const eventTerpilih = eventsKalender.find((e) => e.id === itemTerbukaId);
  const { data: daftarOrang = [] } = useDaftarOrang(eventTerpilih?.project_id);
  const { data: daftarItemProyekTerpilih = [] } = useDaftarItem({
    project_id: eventTerpilih?.project_id,
    review_state: 'confirmed',
  });

  const tampilkanToast = useCallback((pesan: string, aksiUrungkan?: () => void) => {
    setToast({ id: Date.now(), pesan, aksiUrungkan, labelAksi: TEKS_UI.koreksi.toastUrungkan });
  }, []);

  const tanganiBuatProyek = async (masukan: MasukanBuatProyek) => {
    const baru = await buatProyek.mutateAsync(masukan);
    setModalBuka(false);
    void navigasi(`/projects/${baru.id}`);
  };

  const pesanGalat =
    buatProyek.error instanceof GalatApi
      ? buatProyek.error.message
      : buatProyek.error
        ? 'Gagal menyimpan proyek.'
        : null;

  if (isLoading || memuatArsip) {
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

  // Progressive Onboarding saat belum punya proyek aktif maupun arsip sama sekali.
  if (daftarProyek.length === 0 && daftarArsip.length === 0) {
    return (
      <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
        <header className="border-b border-[var(--border)]">
          <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
            <span className="font-display text-xl font-semibold">
              <MerekNotula />
            </span>
            <div className="flex items-center gap-2">
              <TombolTema />
              <button
                type="button"
                onClick={async () => {
                  await keluarMutation.mutateAsync();
                  void navigasi('/login', { replace: true });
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

  const hariIni = new Date().toISOString().slice(0, 10);
  const eventMendesak = eventsKalender.filter(
    (ev) => ev.due_at.slice(0, 10) <= hariIni && ev.work_state !== 'done',
  );

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} onBuatProyek={() => setModalBuka(true)}>
      <div className="mx-auto max-w-6xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--text)]">
              {TEKS_UI.beranda.sapaan} {profil?.user.name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.beranda.subSapaan}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
              }
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
            >
              <MagnifyingGlass size={15} />
              <span>Cari cepat</span>
              <kbd className="font-mono-notula rounded border border-[var(--border)] px-1.5 py-0.5 text-[10px]">
                Ctrl K
              </kbd>
            </button>
            <button
              type="button"
              onClick={() => setModalBuka(true)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              <Plus size={16} />
              <span>{TEKS_UI.beranda.menuProyekBaru.replace('+ ', '')}</span>
            </button>
          </div>
        </div>

        {/* Grid Card Proyek (prefetch saat hover) */}
        <section>
          <h2 className="text-sm font-medium text-[var(--text-muted)]">
            {TEKS_UI.beranda.daftarProyekJudul}
          </h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {daftarProyek.map((proyek) => {
              const jumlahDrafProyek = semuaDraf.filter((d) => d.project_id === proyek.id).length;
              return (
                <article
                  key={proyek.id}
                  onMouseEnter={() => prefetchProyek(proyek.id)}
                  onFocus={() => prefetchProyek(proyek.id)}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <PenandaProyek warna={proyek.color} tampilkanLabel />
                      <span className="text-xs text-[var(--text-muted)]">
                        {TEKS_UI.kategoriLabel[proyek.category as KategoriProyek] ??
                          proyek.category}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                      {proyek.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                      {proyek.focus_summary}
                    </p>
                    {jumlahDrafProyek > 0 ? (
                      <Link
                        to={`/projects/${proyek.id}/review`}
                        className="mt-3 inline-block rounded-md bg-[var(--warning-soft)] px-2 py-0.5 text-xs font-medium text-[var(--warning)]"
                      >
                        {jumlahDrafProyek} draf menunggu
                      </Link>
                    ) : null}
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
                      onClick={async () => {
                        await arsipkanProyek.mutateAsync(proyek.id);
                        tampilkanToast(TEKS_UI.beranda.toastDiarsipkan, () => {
                          void pulihkanProyek.mutateAsync(proyek.id);
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                    >
                      <Archive size={14} />
                      <span>{TEKS_UI.beranda.arsipkan}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {daftarArsip.length > 0 ? (
            <div className="mt-5">
              <button
                type="button"
                onClick={() => setArsipTerbuka((v) => !v)}
                aria-expanded={arsipTerbuka}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {arsipTerbuka ? <CaretDown size={14} /> : <CaretRight size={14} />}
                <Archive size={14} />
                <span>
                  {TEKS_UI.beranda.arsipJudul} ({daftarArsip.length})
                </span>
              </button>

              {arsipTerbuka ? (
                <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {daftarArsip.map((arsip) => (
                    <article
                      key={arsip.id}
                      className="flex flex-col justify-between rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <PenandaProyek warna={arsip.color} tampilkanLabel />
                          <span className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                            {arsip.archived_at ? arsip.archived_at.slice(0, 10) : ''}
                          </span>
                        </div>
                        <h3 className="mt-3 text-base font-semibold text-[var(--text)]">
                          {arsip.name}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-sm text-[var(--text-muted)]">
                          {arsip.focus_summary}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await pulihkanProyek.mutateAsync(arsip.id);
                            if (daftarArsip.length <= 1) {
                              setArsipTerbuka(false);
                            }
                            tampilkanToast(TEKS_UI.beranda.toastDipulihkan);
                          }}
                          disabled={pulihkanProyek.isPending}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                        >
                          <ArrowCounterClockwise size={14} />
                          <span>{TEKS_UI.beranda.pulihkan}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setProyekHapusId(arsip.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash size={14} />
                          <span>{TEKS_UI.beranda.hapusPermanen}</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* Perlu Perhatian (Actionable Only) */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text)]">
              {TEKS_UI.perhatian.judul} - {TEKS_UI.perhatian.menungguKoreksi}
            </h2>
            {semuaDraf.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">{TEKS_UI.perhatian.semuaAman}</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border)] text-xs">
                {semuaDraf.slice(0, 5).map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                    <span className="truncate font-medium text-[var(--text)]">
                      <strong className="font-mono-notula mr-2 text-[var(--text-muted)]">
                        {d.display_code}
                      </strong>
                      {d.title}
                    </span>
                    <Link
                      to={`/projects/${d.project_id}/review`}
                      className="shrink-0 font-medium text-[var(--info)] hover:underline"
                    >
                      Periksa
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--text)]">
              {TEKS_UI.perhatian.tenggatTerdekat}
            </h2>
            {eventMendesak.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--text-muted)]">{TEKS_UI.perhatian.semuaAman}</p>
            ) : (
              <ul className="mt-3 divide-y divide-[var(--border)] text-xs">
                {eventMendesak.slice(0, 5).map((ev) => (
                  <li key={ev.id} className="flex items-center justify-between gap-2 py-2">
                    <button
                      type="button"
                      onClick={() => setItemTerbukaId(ev.id)}
                      className="truncate text-left font-medium text-[var(--text)] hover:underline"
                    >
                      <strong className="font-mono-notula mr-2 text-[var(--text-muted)]">
                        {ev.display_code}
                      </strong>
                      {ev.title}
                    </button>
                    <span className="font-mono-notula shrink-0 text-[var(--danger)]">
                      {ev.due_at.slice(0, 10)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Ringkasan Kalender Universal */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text)]">
              {TEKS_UI.kalender.judulUniversal}
            </h2>
            <Link to="/calendar" className="text-xs font-medium text-[var(--info)] hover:underline">
              Buka kalender penuh
            </Link>
          </div>
          <GridKalender
            events={eventsKalender}
            modeAwal="minggu"
            onKlikEvent={(id) => setItemTerbukaId(id)}
          />
        </section>
      </div>

      {eventTerpilih ? (
        <SidePeekItem
          itemId={itemTerbukaId}
          projectId={eventTerpilih.project_id}
          daftarItemProyek={daftarItemProyekTerpilih}
          daftarOrang={daftarOrang}
          onTutup={() => setItemTerbukaId(null)}
          onNotifikasi={tampilkanToast}
        />
      ) : null}
      <ToastUndo toast={toast} onTutup={() => setToast(null)} />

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
      <ModalAksesibel
        terbuka={Boolean(proyekHapusId)}
        judul={TEKS_UI.beranda.modalHapusJudul}
        onTutup={() => setProyekHapusId(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-muted)]">{TEKS_UI.beranda.modalHapusIsi}</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setProyekHapusId(null)}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.beranda.modalBatal}
            </button>
            <button
              type="button"
              disabled={hapusPermanen.isPending}
              onClick={async () => {
                if (!proyekHapusId) return;
                await hapusPermanen.mutateAsync(proyekHapusId);
                setProyekHapusId(null);
                tampilkanToast(TEKS_UI.beranda.toastDihapusPermanen);
              }}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--danger)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:opacity-90 disabled:opacity-60"
            >
              {TEKS_UI.beranda.modalHapusKonfirmasi}
            </button>
          </div>
        </div>
      </ModalAksesibel>
    </KerangkaSidebar>
  );
}
