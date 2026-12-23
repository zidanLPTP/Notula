import { useState, type ChangeEvent } from 'react';
import {
  ArrowsClockwiseIcon,
  FileTextIcon,
  TrashIcon,
  UploadSimpleIcon,
} from '@phosphor-icons/react';
import { useParams } from 'react-router-dom';
import type { DokumenDto, MIME_DOKUMEN_DIIZINKAN } from '@notula/shared';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  useDaftarDokumen,
  useDetailDokumen,
  useHapusDokumen,
  useProsesUlangDokumen,
  useUnggahDokumen,
} from '../../hooks/useDokumen.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

type MimeDokumen = (typeof MIME_DOKUMEN_DIIZINKAN)[number];

const PETA_MIME_EKSTENSI: Record<string, MimeDokumen> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
};

function deteksiMimeDariFile(file: File): MimeDokumen | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext in PETA_MIME_EKSTENSI) {
    return PETA_MIME_EKSTENSI[ext]!;
  }
  const kandidat = Object.values(PETA_MIME_EKSTENSI);
  return kandidat.includes(file.type as MimeDokumen) ? (file.type as MimeDokumen) : null;
}

function bacaFileKeBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const hasil = typeof reader.result === 'string' ? reader.result : '';
      const bersih = hasil.includes(',') ? (hasil.split(',').pop() ?? '') : hasil;
      resolve(bersih);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas.'));
    reader.readAsDataURL(file);
  });
}

function formatUkuran(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function labelStatusDokumen(status: DokumenDto['extraction_status']): {
  teks: string;
  kelas: string;
} {
  if (status === 'completed') {
    return {
      teks: TEKS_UI.dokumenProyek.statusSelesai,
      kelas: 'bg-[var(--success-soft)] text-[var(--success)]',
    };
  }
  if (status === 'partial_no_vlm') {
    return {
      teks: TEKS_UI.dokumenProyek.statusSebagianVlm,
      kelas: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    };
  }
  if (status === 'failed') {
    return {
      teks: TEKS_UI.dokumenProyek.statusGagal,
      kelas: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    };
  }
  return {
    teks: TEKS_UI.dokumenProyek.statusMemproses,
    kelas: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
  };
}

function PanelPotonganDokumen(
  props: Readonly<{ projectId: string; docId: string; onTutup: () => void }>,
) {
  const { data, isLoading } = useDetailDokumen(props.projectId, props.docId);

  return (
    <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-[var(--text)]">
          {TEKS_UI.dokumenProyek.judulPotongan}: {data?.document.filename ?? '...'}
        </h2>
        <button
          type="button"
          onClick={props.onTutup}
          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
        >
          {TEKS_UI.dokumenProyek.tombolTutupPotongan}
        </button>
      </div>

      {isLoading ? (
        <p className="text-xs text-[var(--text-muted)]">{TEKS_UI.sedangMemuat}</p>
      ) : (
        <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
          {(data?.chunks ?? []).map((chunk) => (
            <article
              key={chunk.id}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3"
            >
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                <span className="font-mono-notula rounded bg-[var(--surface)] px-1.5 py-0.5 font-semibold text-[var(--text)]">
                  #{chunk.chunk_index + 1}
                </span>
                {chunk.page_number ? <span>Hal. {chunk.page_number}</span> : null}
                <span className="rounded bg-[var(--surface)] px-1.5 py-0.5 uppercase">
                  {chunk.element_type}
                </span>
                {chunk.visual_summary_status === 'needs_vlm' ? (
                  <span className="rounded-full bg-[var(--warning-soft)] px-2 py-0.5 font-medium text-[var(--warning)]">
                    {TEKS_UI.dokumenProyek.badgeButuhVlm}
                  </span>
                ) : null}
                {chunk.visual_summary_status === 'described' ? (
                  <span className="rounded-full bg-[var(--success-soft)] px-2 py-0.5 font-medium text-[var(--success)]">
                    {TEKS_UI.dokumenProyek.badgeTedeskripsiVlm}
                  </span>
                ) : null}
                {chunk.caption_or_heading ? (
                  <span className="font-medium text-[var(--text)]">{chunk.caption_or_heading}</span>
                ) : null}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--text)]">
                {chunk.content_text}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function HalamanDokumenProyek() {
  const { id: projectId = '' } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarDokumen = [], isLoading } = useDaftarDokumen(projectId);
  const unggahMutation = useUnggahDokumen(projectId);
  const prosesUlangMutation = useProsesUlangDokumen(projectId);
  const hapusMutation = useHapusDokumen(projectId);

  const [simpanMentah, setSimpanMentah] = useState(true);
  const [dokTerpilih, setDokTerpilih] = useState<string | null>(null);
  const [pesanSukses, setPesanSukses] = useState('');
  const [galat, setGalat] = useState('');

  const tanganiPilihBerkas = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setGalat('');
    setPesanSukses('');

    const mime = deteksiMimeDariFile(file);
    if (!mime) {
      setGalat(
        'Format berkas belum didukung. Gunakan PDF, PNG, JPG, WebP, TXT, MD, atau CSV.',
      );
      return;
    }

    try {
      const dataBase64 = await bacaFileKeBase64(file);
      await unggahMutation.mutateAsync({
        filename: file.name,
        mime_type: mime,
        data_base64: dataBase64,
        keep_raw_file: simpanMentah,
      });
      setPesanSukses(TEKS_UI.dokumenProyek.unggahSukses);
    } catch (err) {
      setGalat(
        err instanceof GalatApi ? err.message : 'Gagal mengunggah dokumen pendukung.',
      );
    }
  };

  const tanganiProsesUlang = async (docId: string) => {
    setGalat('');
    setPesanSukses('');
    try {
      await prosesUlangMutation.mutateAsync(docId);
      setPesanSukses(TEKS_UI.dokumenProyek.prosesUlangSukses);
    } catch (err) {
      setGalat(err instanceof GalatApi ? err.message : 'Gagal memproses ulang dokumen.');
    }
  };

  const tanganiHapus = async (docId: string) => {
    setGalat('');
    setPesanSukses('');
    try {
      await hapusMutation.mutateAsync(docId);
      if (dokTerpilih === docId) setDokTerpilih(null);
      setPesanSukses(TEKS_UI.dokumenProyek.hapusSukses);
    } catch (err) {
      setGalat(err instanceof GalatApi ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <FileTextIcon size={18} />
            <span>{proyek?.name ?? TEKS_UI.sedangMemuat}</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.dokumenProyek.judul}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.dokumenProyek.subjudul}</p>
        </header>

        <section className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[var(--text-muted)]">{TEKS_UI.dokumenProyek.batasFormat}</p>
            <label className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]">
              <UploadSimpleIcon size={16} />
              <span>
                {unggahMutation.isPending
                  ? TEKS_UI.dokumenProyek.sedangMengunggah
                  : TEKS_UI.dokumenProyek.tombolPilihBerkas}
              </span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv"
                disabled={unggahMutation.isPending}
                onChange={(e) => void tanganiPilihBerkas(e)}
                className="sr-only"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <input
              type="checkbox"
              checked={simpanMentah}
              onChange={(e) => setSimpanMentah(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border)]"
            />
            <span>{TEKS_UI.dokumenProyek.labelSimpanMentah}</span>
          </label>

          {galat ? (
            <p
              role="alert"
              className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
            >
              {galat}
            </p>
          ) : null}

          {pesanSukses ? (
            <output className="block rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]">
              {pesanSukses}
            </output>
          ) : null}
        </section>

        {dokTerpilih ? (
          <PanelPotonganDokumen
            projectId={projectId}
            docId={dokTerpilih}
            onTutup={() => setDokTerpilih(null)}
          />
        ) : null}

        <section className="space-y-3">
          {(() => {
            if (isLoading) {
              return <p className="text-sm text-[var(--text-muted)]">{TEKS_UI.sedangMemuat}</p>;
            }
            if (daftarDokumen.length === 0) {
              return (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-8 text-center">
                  <p className="text-sm font-medium text-[var(--text)]">
                    {TEKS_UI.dokumenProyek.kosongJudul}
                  </p>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    {TEKS_UI.dokumenProyek.kosongIsi}
                  </p>
                </div>
              );
            }
            return (
              <div className="grid gap-3">
                {daftarDokumen.map((doc) => {
                  const badge = labelStatusDokumen(doc.extraction_status);
                  return (
                    <article
                      key={doc.id}
                      className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-semibold text-[var(--text)]">
                            {doc.filename}
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge.kelas}`}>
                            {badge.teks}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatUkuran(doc.byte_size)}
                          {doc.page_count ? ` · ${doc.page_count} halaman` : ''}
                          {` · ${doc.chunk_count ?? 0} potongan`}
                          {(doc.needs_vlm_count ?? 0) > 0
                            ? ` · ${doc.needs_vlm_count} perlu VLM`
                            : ''}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDokTerpilih(doc.id)}
                          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                        >
                          {TEKS_UI.dokumenProyek.tombolLihatPotongan}
                        </button>
                        <button
                          type="button"
                          disabled={prosesUlangMutation.isPending}
                          onClick={() => void tanganiProsesUlang(doc.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-60"
                        >
                          <ArrowsClockwiseIcon size={13} />
                          <span>{TEKS_UI.dokumenProyek.tombolProsesUlang}</span>
                        </button>
                        <button
                          type="button"
                          disabled={hapusMutation.isPending}
                          onClick={() => void tanganiHapus(doc.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--danger)] px-3 py-1.5 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-60"
                        >
                          <TrashIcon size={13} />
                          <span>{TEKS_UI.dokumenProyek.tombolHapus}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </section>
      </div>
    </KerangkaSidebar>
  );
}
