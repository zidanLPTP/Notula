import { useState, type SyntheticEvent } from 'react';
import { ArrowRightIcon, ChatCircleText, FileTextIcon, MagnifyingGlass } from '@phosphor-icons/react';
import { Link, useParams } from 'react-router-dom';
import type { TanyaProyekResponDto } from '@notula/shared';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { GalatApi, panggilApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanTanyaProyek() {
  const { id: projectId = '' } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);

  const [pertanyaan, setPertanyaan] = useState('');
  const [sedangCari, setSedangCari] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [hasil, setHasil] = useState<TanyaProyekResponDto | null>(null);

  const kirimPertanyaan = async (teksPertanyaan: string) => {
    const bersih = teksPertanyaan.trim();
    if (bersih.length < 2) {
      setGalat('Tuliskan pertanyaan minimal 2 karakter.');
      return;
    }

    setGalat(null);
    setSedangCari(true);
    try {
      const respon = await panggilApi<TanyaProyekResponDto>(`/api/v1/projects/${projectId}/ask`, {
        method: 'POST',
        body: { question: bersih, max_sources: 6 },
      });
      setHasil(respon);
    } catch (err) {
      setGalat(
        err instanceof GalatApi
          ? err.message
          : 'Gagal mencari jawaban dari catatan proyek. Coba lagi.',
      );
    } finally {
      setSedangCari(false);
    }
  };

  const tanganiSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    void kirimPertanyaan(pertanyaan);
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <div className="flex items-center gap-2 text-sm text-[var(--text-muted)]">
            <ChatCircleText size={18} />
            <span>{proyek?.name ?? TEKS_UI.sedangMemuat}</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.tanyaProyek.judul}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.tanyaProyek.subjudul}</p>
        </header>

        <form onSubmit={tanganiSubmit} className="space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <label htmlFor="input-tanya-proyek" className="sr-only">
              {TEKS_UI.tanyaProyek.judul}
            </label>
            <input
              id="input-tanya-proyek"
              type="text"
              value={pertanyaan}
              onChange={(e) => setPertanyaan(e.target.value)}
              placeholder={TEKS_UI.tanyaProyek.placeholderPertanyaan}
              className="min-h-[44px] flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 text-sm text-[var(--text)] outline-none focus:border-[var(--border-strong)]"
            />
            <button
              type="submit"
              disabled={sedangCari}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
            >
              <MagnifyingGlass size={16} />
              <span>
                {sedangCari ? TEKS_UI.tanyaProyek.sedangMencari : TEKS_UI.tanyaProyek.tombolCari}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {TEKS_UI.tanyaProyek.contohPertanyaan.map((contoh) => (
              <button
                key={contoh}
                type="button"
                onClick={() => {
                  setPertanyaan(contoh);
                  void kirimPertanyaan(contoh);
                }}
                className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
              >
                {contoh}
              </button>
            ))}
          </div>
        </form>

        {galat ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
          >
            {galat}
          </div>
        ) : null}

        {hasil ? (
          <div className="space-y-5">
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {TEKS_UI.tanyaProyek.judulRingkasan}
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--text)]">
                {hasil.answer}
              </p>
            </section>

            {hasil.citations.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  {TEKS_UI.tanyaProyek.judulKutipan} ({hasil.citations.length})
                </h2>
                <div className="grid gap-3">
                  {hasil.citations.map((sitasi) => {
                    const nomorSegmen = `#${String(sitasi.segment_idx).padStart(3, '0')}`;
                    return (
                      <article
                        key={sitasi.segment_id}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                            <span className="font-mono-notula rounded bg-[var(--surface-2)] px-2 py-0.5 font-semibold text-[var(--text)]">
                              {nomorSegmen}
                            </span>
                            <span className="font-medium text-[var(--text)]">
                              {sitasi.source_title}
                            </span>
                            {sitasi.speaker_label ? (
                              <span>· {sitasi.speaker_label}</span>
                            ) : null}
                          </div>
                          <Link
                            to={`/projects/${projectId}/sources/${sitasi.source_id}?seg=${sitasi.segment_idx}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text)] underline-offset-4 hover:underline"
                          >
                            <span>{TEKS_UI.tanyaProyek.labelSumber}</span>
                            <ArrowRightIcon size={13} />
                          </Link>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
                          &ldquo;{sitasi.quote}&rdquo;
                        </p>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {(hasil.document_citations?.length ?? 0) > 0 ? (
              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  {TEKS_UI.tanyaProyek.judulKutipanDokumen} ({hasil.document_citations?.length ?? 0})
                </h2>
                <div className="grid gap-3">
                  {(hasil.document_citations ?? []).map((dok) => (
                    <article
                      key={dok.chunk_id}
                      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <FileTextIcon size={14} />
                          <span className="font-medium text-[var(--text)]">{dok.filename}</span>
                          {dok.page_number ? <span>· Hal. {dok.page_number}</span> : null}
                          <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 uppercase">
                            {dok.element_type}
                          </span>
                        </div>
                        <Link
                          to={`/projects/${projectId}/documents`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text)] underline-offset-4 hover:underline"
                        >
                          <span>{TEKS_UI.tanyaProyek.labelBukaDokumen}</span>
                          <ArrowRightIcon size={13} />
                        </Link>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text)]">
                        &ldquo;{dok.quote}&rdquo;
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-8 text-center">
            <p className="text-sm font-medium text-[var(--text)]">
              {TEKS_UI.tanyaProyek.kosongJudul}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">{TEKS_UI.tanyaProyek.kosongIsi}</p>
          </div>
        )}
      </div>
    </KerangkaSidebar>
  );
}
