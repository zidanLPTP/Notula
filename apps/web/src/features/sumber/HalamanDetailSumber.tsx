import { useEffect, useRef, useState } from 'react';
import { ArrowsClockwise, CircleNotch, ShareNetwork, Trash } from '@phosphor-icons/react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import type { PeringatanDuplikatDto } from '@notula/shared';
import { ResponStatus } from '../../components/ilustrasi/ResponStatus.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { ModalAksesibel } from '../../components/ModalAksesibel.js';
import { ModalBagikan } from '../../components/ModalBagikan.js';
import {
  ModalItemDariSegmen,
  useSeleksiSatuSegmen,
  type KandidatKutipanSegmen,
} from '../../components/ModalItemDariSegmen.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import {
  useDetailSumber,
  useHapusTeksMentah,
  useProsesUlangSumber,
} from '../../hooks/useSumber.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

function formatNomorSegmen(idx: number): string {
  return `#${String(idx).padStart(3, '0')}`;
}

function formatMsKeMenitDetik(ms: number): string {
  const totalDetik = Math.floor(ms / 1000);
  const menit = Math.floor(totalDetik / 60);
  const detik = totalDetik % 60;
  return `${String(menit).padStart(2, '0')}:${String(detik).padStart(2, '0')}`;
}

function formatWaktuSegmen(
  ts: string | null,
  startMs: number | null,
  endMs: number | null,
): string {
  if (ts) {
    const tgl = new Date(ts);
    if (!Number.isNaN(tgl.getTime())) {
      return tgl.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  if (startMs !== null) {
    const awal = formatMsKeMenitDetik(startMs);
    return endMs !== null ? `${awal}–${formatMsKeMenitDetik(endMs)}` : awal;
  }
  return '';
}

export function HalamanDetailSumber() {
  const { id: projectId = '', sourceId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const segSorot = Number(searchParams.get('seg') || 0);
  const lokasi = useLocation();
  const duplicateWarning = (
    lokasi.state as { duplicateWarning?: PeringatanDuplikatDto | null } | null
  )?.duplicateWarning;

  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarOrang = [] } = useDaftarOrang(projectId);
  const { data: detail, isLoading, isError } = useDetailSumber(sourceId);
  const prosesUlang = useProsesUlangSumber(projectId, sourceId);
  const hapusMentah = useHapusTeksMentah(projectId, sourceId);

  const [modalHapusBuka, setModalHapusBuka] = useState(false);
  const [bagikanBuka, setBagikanBuka] = useState(false);
  const [kandidatManual, setKandidatManual] = useState<KandidatKutipanSegmen | null>(null);
  const [toast, setToast] = useState<DataToast | null>(null);
  const wadahSegmenRef = useRef<HTMLUListElement | null>(null);
  const jumlahSegmen = detail?.segments.length ?? 0;
  const { seleksi, bersihkanSeleksi } = useSeleksiSatuSegmen({
    aktif: jumlahSegmen > 0,
    containerRef: wadahSegmenRef,
  });

  useEffect(() => {
    if (!segSorot || !detail?.segments.length) return;
    const target = document.getElementById(`seg-${segSorot}`);
    if (!target) return;
    const kurangiGerak =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView?.({
      behavior: kurangiGerak ? 'auto' : 'smooth',
      block: 'center',
    });
  }, [segSorot, detail?.segments.length]);

  if (isLoading) {
    return (
      <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek ?? null}>
        <div className="mx-auto max-w-4xl space-y-4">
          <div className="h-10 w-64 rounded-lg bg-[var(--surface-hover)]" />
          <div className="h-44 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]" />
        </div>
      </KerangkaSidebar>
    );
  }

  if (isError || !detail) {
    return (
      <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek ?? null}>
        <div className="mx-auto max-w-lg rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h1 className="text-lg font-semibold text-[var(--text)]">
            {TEKS_UI.galat.notFoundJudul}
          </h1>
          <Link
            to={`/projects/${projectId}`}
            className="mt-4 inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)]"
          >
            {TEKS_UI.sumber.detailJudulKembali.replace('← ', '')}
          </Link>
        </div>
      </KerangkaSidebar>
    );
  }

  const { source: sumber, segments } = detail;
  const pesanGalatAksi =
    prosesUlang.error instanceof GalatApi
      ? prosesUlang.error.message
      : hapusMentah.error instanceof GalatApi
        ? hapusMentah.error.message
        : null;

  const labelPembicaraStatus = sumber.meta.single_speaker_owner
    ? TEKS_UI.sumber.catatanPribadiAktif
    : sumber.meta.has_speakers
      ? TEKS_UI.sumber.adaPembicara
      : TEKS_UI.sumber.tanpaPembicara;

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek ?? null}>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
          <div>
            <Link
              to={`/projects/${projectId}`}
              className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {TEKS_UI.sumber.detailJudulKembali}
            </Link>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--surface-hover)] px-2 py-0.5 text-xs font-medium text-[var(--text)]">
                {sumber.type === 'audio'
                  ? TEKS_UI.ruangProyek.jenisAudio
                  : TEKS_UI.ruangProyek.jenisTeks}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                  sumber.status === 'failed'
                    ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    : sumber.status === 'processing' || sumber.status === 'pending'
                      ? 'bg-[var(--info-soft)] text-[var(--info)]'
                      : 'bg-[var(--success-soft)] text-[var(--success)]'
                }`}
              >
                {TEKS_UI.sumber.labelStatus[sumber.status]}
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">{sumber.title}</h1>
            {sumber.progress_step ? (
              <p className="mt-1 text-sm text-[var(--text-muted)]">{sumber.progress_step}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sumber.status === 'done' ? (
              <Link
                to={`/projects/${projectId}/review/${sumber.id}`}
                className="notula-konten-masuk inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98]"
              >
                {TEKS_UI.ruangProyek.bukaMejaKoreksi}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setBagikanBuka(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              <ShareNetwork size={16} />
              <span>{TEKS_UI.berbagi.tombolBagikan}</span>
            </button>
            <button
              type="button"
              disabled={!sumber.raw_text || prosesUlang.isPending}
              onClick={() => void prosesUlang.mutateAsync()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
            >
              <ArrowsClockwise size={16} />
              <span>{TEKS_UI.sumber.tombolProsesUlang}</span>
            </button>

            {sumber.raw_text !== null ? (
              <button
                type="button"
                disabled={hapusMentah.isPending}
                onClick={() => setModalHapusBuka(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] px-3.5 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-50"
              >
                <Trash size={16} />
                <span>{TEKS_UI.sumber.tombolHapusMentah}</span>
              </button>
            ) : null}
          </div>
        </header>

        {sumber.status === 'processing' || sumber.status === 'pending' ? (
          <div
            role="status"
            aria-live="polite"
            className="notula-konten-masuk flex items-start gap-3 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-4 shadow-xs"
          >
            <CircleNotch
              size={20}
              weight="bold"
              className="notula-spinner mt-0.5 shrink-0 text-[var(--info)]"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-medium text-[var(--text)]">
                {TEKS_UI.sumber.prosesMembacaJudul}
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {TEKS_UI.sumber.prosesMembacaSub}
              </p>
            </div>
          </div>
        ) : null}

        {duplicateWarning ? (
          <div
            role="status"
            className="rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] p-4 text-sm text-[var(--warning)]"
          >
            <p className="font-semibold">{TEKS_UI.sumber.peringatanDuplikatJudul}</p>
            <p className="mt-1">{duplicateWarning.message}</p>
          </div>
        ) : null}

        {pesanGalatAksi ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
          >
            {pesanGalatAksi}
          </div>
        ) : null}

        <dl className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.sumber.detailFormat}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[var(--text)]">
              {TEKS_UI.sumber.labelFormat[sumber.meta.detected_format]}
            </dd>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.sumber.detailPembicara}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[var(--text)]">{labelPembicaraStatus}</dd>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <dt className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.sumber.detailRetensi}
            </dt>
            <dd className="mt-1 text-sm font-medium text-[var(--text)]">
              {TEKS_UI.sumber.opsiRetensi[sumber.retention]}
            </dd>
          </div>
        </dl>

        {sumber.meta.participants.length > 0 ? (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {TEKS_UI.sumber.detailPeserta}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {sumber.meta.participants.map((nama) => (
                <span
                  key={nama}
                  className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-xs text-[var(--text)]"
                >
                  {nama}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        <section aria-labelledby="judul-lembar-segmen">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="judul-lembar-segmen" className="text-base font-semibold text-[var(--text)]">
              {TEKS_UI.sumber.lembarSegmenJudul}
            </h2>
            <span className="font-mono-notula text-xs text-[var(--text-muted)]">
              {segments.length} {TEKS_UI.ruangProyek.jumlahBarisSatuan}
            </span>
          </div>

          {segments.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <ResponStatus
                status="sumber_terhapus"
                ukuran="ringkas"
                tampilkanKode={false}
                deskripsi={TEKS_UI.sumber.lembarKosong}
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              <ul ref={wadahSegmenRef} className="divide-y divide-[var(--border)]">
                {segments.map((seg) => {
                  const labelWaktu = formatWaktuSegmen(seg.ts, seg.start_ms, seg.end_ms);
                  const tersorot = segSorot > 0 && seg.idx === segSorot;
                  return (
                    <li
                      id={`seg-${seg.idx}`}
                      key={seg.id}
                      data-tersorot={tersorot ? 'true' : undefined}
                      className={`flex flex-col gap-2 px-4 py-3 transition-colors sm:flex-row sm:items-start sm:gap-4 ${
                        tersorot ? 'bg-[var(--highlight-active)] text-[var(--highlight-ink)]' : ''
                      }`}
                    >
                      <span className="font-mono-notula shrink-0 pt-0.5 text-xs text-[var(--text-muted)]">
                        {formatNomorSegmen(seg.idx)}
                      </span>

                      <div
                        data-segment-id={seg.id}
                        data-source-id={sourceId}
                        data-segment-idx={seg.idx}
                        className="min-w-0 flex-1"
                      >
                        {seg.speaker_label || labelWaktu ? (
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            {seg.speaker_label ? (
                              <span className="text-xs font-semibold text-[var(--text)]">
                                {seg.speaker_label}
                              </span>
                            ) : null}
                            {labelWaktu ? (
                              <span className="font-mono-notula text-[11px] text-[var(--text-muted)]">
                                {labelWaktu}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                        <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--text)]">
                          {seg.text}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setKandidatManual({
                            sourceId,
                            segmentId: seg.id,
                            segmentIdx: seg.idx,
                            quote: seg.text.slice(0, 200),
                          })
                        }
                        className="shrink-0 self-start rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                      >
                        {TEKS_UI.koreksi.jadikanItemBaris}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>
      </div>

      {seleksi ? (
        <button
          type="button"
          style={{ top: `${seleksi.top}px`, left: `${seleksi.left}px` }}
          onClick={() => {
            setKandidatManual(seleksi);
            bersihkanSeleksi();
          }}
          className="fixed z-40 rounded-lg border border-[var(--border-strong)] bg-[var(--action)] px-3 py-1.5 text-xs font-medium text-[var(--action-contrast)] shadow-md"
        >
          {TEKS_UI.koreksi.jadikanItemTombol}
        </button>
      ) : null}

      <ModalItemDariSegmen
        kandidat={kandidatManual}
        projectId={projectId}
        daftarOrang={daftarOrang}
        onTutup={() => setKandidatManual(null)}
        onSukses={(pesan) => setToast({ id: Date.now(), pesan })}
      />

      <ToastUndo toast={toast} onTutup={() => setToast(null)} />

      <ModalAksesibel
        terbuka={modalHapusBuka}
        judul={TEKS_UI.sumber.judulModalHapusMentah}
        onTutup={() => setModalHapusBuka(false)}
      >
        <p className="text-sm leading-relaxed text-[var(--text-muted)]">
          {TEKS_UI.sumber.isiModalHapusMentah}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => setModalHapusBuka(false)}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
          >
            {TEKS_UI.sumber.batal}
          </button>
          <button
            type="button"
            disabled={hapusMentah.isPending}
            onClick={async () => {
              await hapusMentah.mutateAsync();
              setModalHapusBuka(false);
            }}
            className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--danger)] px-4 text-sm font-medium text-[var(--action-contrast)] disabled:opacity-60"
          >
            {TEKS_UI.sumber.konfirmasiHapusMentah}
          </button>
        </div>
      </ModalAksesibel>
      <ModalBagikan
        terbuka={bagikanBuka}
        onTutup={() => setBagikanBuka(false)}
        targetType="source"
        targetId={sumber.id}
        judulTarget={sumber.title}
      />
    </KerangkaSidebar>
  );
}
