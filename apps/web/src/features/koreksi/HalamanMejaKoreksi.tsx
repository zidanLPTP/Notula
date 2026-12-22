import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowClockwise, Check, PencilSimple, X } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { JENIS_ITEM, type ItemDto, type ItemKind, type ProposalItemDto } from '@notula/shared';
import { ResponStatus } from '../../components/ilustrasi/ResponStatus.js';
import {
  IkonJenisItem,
  IkonMesinBawaan,
  IkonModeHemat,
  IkonPemeriksaanLanjutan,
} from '../../components/ikon/IkonNotula.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  ModalItemDariSegmen,
  useSeleksiSatuSegmen,
  type KandidatKutipanSegmen,
} from '../../components/ModalItemDariSegmen.js';
import { ModalTinjauGabung } from '../../components/ModalTinjauGabung.js';
import { SkeletonMejaKoreksi } from '../../components/SkeletonLayar.js';
import { ToastUndo, type DataToast } from '../../components/ToastUndo.js';
import {
  useAksiMassalItem,
  useDaftarItem,
  useSuntingItem,
} from '../../hooks/useItem.js';
import { useDaftarOrang } from '../../hooks/useOrang.js';
import {
  useAbaikanProposal,
  useDaftarProposal,
  useTerimaProposal,
} from '../../hooks/useProposal.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { useDaftarSumber, useDetailSumber, useProsesUlangSumber } from '../../hooks/useSumber.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanMejaKoreksi() {
  const { id: projectId, sourceId } = useParams();
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarSumber = [] } = useDaftarSumber(projectId);
  const { data: daftarOrang = [] } = useDaftarOrang(projectId);

  const { data: daftarDraf = [], isLoading: memuatDraf } = useDaftarItem({
    project_id: projectId,
    source_id: sourceId,
    review_state: 'draft',
  });
  const { data: usulanPending = [] } = useDaftarProposal(projectId, 'pending');

  const sumberAktifId =
    sourceId ?? daftarDraf[0]?.mentions?.[0]?.source_id ?? daftarSumber[0]?.id ?? undefined;

  const { data: detailSumber } = useDetailSumber(sumberAktifId);

  const [indeksAktif, setIndeksAktif] = useState(0);
  const [hoverDrafId, setHoverDrafId] = useState<string | null>(null);
  const [sorotSegmenIdx, setSorotSegmenIdx] = useState<number | null>(null);
  const [drafKeluarIds, setDrafKeluarIds] = useState<Record<string, boolean>>({});
  const [drafProsesIds, setDrafProsesIds] = useState<Record<string, boolean>>({});
  const hoverTimerRef = useRef<number | null>(null);
  const wadahDrafRef = useRef<HTMLDivElement | null>(null);
  const [sedangSuntingId, setSedangSuntingId] = useState<string | null>(null);
  const [drafJudul, setDrafJudul] = useState('');
  const [drafJenis, setDrafJenis] = useState<ItemKind>('task');
  const [drafPj, setDrafPj] = useState('');
  const [drafTenggat, setDrafTenggat] = useState('');

  const [toast, setToast] = useState<DataToast | null>(null);

  const tampilkanToast = useCallback(
    (pesan: string, opsi?: { jenis?: 'info' | 'galat'; aksiUrungkan?: () => void }) => {
      setToast({
        id: Date.now(),
        pesan,
        jenis: opsi?.jenis ?? 'info',
        aksiUrungkan: opsi?.aksiUrungkan,
        labelAksi: TEKS_UI.koreksi.toastUrungkan,
      });
    },
    [],
  );

  const suntingItem = useSuntingItem({
    onGalatRollback: (msg) => tampilkanToast(msg, { jenis: 'galat' }),
  });
  const queryClient = useQueryClient();
  const prosesUlangSumber = useProsesUlangSumber(projectId ?? '', sumberAktifId ?? '');
  const prevStatusSumberRef = useRef<string | undefined>(undefined);

  const statusSumberAktif = detailSumber?.source.status;
  const sedangProsesUlang =
    prosesUlangSumber.isPending ||
    statusSumberAktif === 'pending' ||
    statusSumberAktif === 'processing';

  useEffect(() => {
    const prev = prevStatusSumberRef.current;
    prevStatusSumberRef.current = statusSumberAktif;
    if ((prev === 'pending' || prev === 'processing') && statusSumberAktif === 'done') {
      void queryClient.invalidateQueries({ queryKey: ['item'] });
      void queryClient.invalidateQueries({ queryKey: ['proposal'] });
      tampilkanToast('Pemrosesan ulang selesai.');
    }
  }, [queryClient, statusSumberAktif, tampilkanToast]);
  const aksiMassal = useAksiMassalItem();
  const terimaProposal = useTerimaProposal();
  const abaikanProposal = useAbaikanProposal();
  const [gabungAktif, setGabungAktif] = useState<{
    proposal: ProposalItemDto;
    draf: ItemDto;
  } | null>(null);
  const [kandidatSegmen, setKandidatSegmen] = useState<KandidatKutipanSegmen | null>(null);
  const wadahSegmenRef = useRef<HTMLDivElement | null>(null);
  const { seleksi, bersihkanSeleksi } = useSeleksiSatuSegmen({
    aktif: Boolean(detailSumber && detailSumber.segments.length > 0),
    containerRef: wadahSegmenRef,
  });

  useEffect(() => {
    if (indeksAktif >= daftarDraf.length && daftarDraf.length > 0) {
      setIndeksAktif(daftarDraf.length - 1);
    }
  }, [daftarDraf.length, indeksAktif]);

  const itemAktif: ItemDto | undefined = daftarDraf[indeksAktif];
  const drafSorotId = hoverDrafId ?? itemAktif?.id ?? null;

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current !== null) {
        window.clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  const segmenDisorot = useMemo(() => {
    const peta = new Map<number, 'aktif' | 'lain'>();
    for (const draf of daftarDraf) {
      const isAktif = drafSorotId === draf.id;
      for (const m of draf.mentions ?? []) {
        if (m.source_id === sumberAktifId && m.segment_idx !== null) {
          const lama = peta.get(m.segment_idx);
          if (isAktif || !lama) {
            peta.set(m.segment_idx, isAktif ? 'aktif' : 'lain');
          }
        }
      }
    }
    return peta;
  }, [daftarDraf, drafSorotId, sumberAktifId]);

  const gulirKeSegmenBukti = useCallback(
    (draf: ItemDto) => {
      const targetMention = (draf.mentions ?? []).find(
        (m) => m.source_id === sumberAktifId && m.segment_idx !== null,
      );
      if (!targetMention || targetMention.segment_idx === null) return;
      const el = wadahSegmenRef.current?.querySelector(
        `[data-segment-idx="${targetMention.segment_idx}"]`,
      );
      if (!el) return;
      const hematGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: hematGerak ? 'auto' : 'smooth', block: 'nearest' });
    },
    [sumberAktifId],
  );

  const gulirKeKartuDraf = useCallback((drafId: string) => {
    const el = wadahDrafRef.current?.querySelector(`[data-draf-id="${drafId}"]`);
    if (!el) return;
    const hematGerak = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: hematGerak ? 'auto' : 'smooth', block: 'nearest' });
  }, []);

  const mulaiSunting = useCallback((item: ItemDto) => {
    setSedangSuntingId(item.id);
    setDrafJudul(item.title);
    setDrafJenis(item.kind);
    setDrafPj(item.assignee_name ?? '');
    setDrafTenggat(item.due_at ? item.due_at.slice(0, 10) : '');
  }, []);

  const jalankanKeputusanDraf = useCallback(
    async (item: ItemDto, statusTujuan: 'confirmed' | 'rejected', pesanSukses: string) => {
      if (drafProsesIds[item.id]) return;
      setDrafProsesIds((prev) => ({ ...prev, [item.id]: true }));
      setDrafKeluarIds((prev) => ({ ...prev, [item.id]: true }));

      const hematGerak =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!hematGerak) {
        await new Promise((r) => window.setTimeout(r, 180));
      }

      try {
        await suntingItem.mutateAsync({
          id: item.id,
          data: { review_state: statusTujuan },
        });
        tampilkanToast(pesanSukses, {
          aksiUrungkan: () => {
            void suntingItem.mutateAsync({ id: item.id, data: { review_state: 'draft' } });
          },
        });
      } catch {
        setDrafKeluarIds((prev) => {
          const salinan = { ...prev };
          delete salinan[item.id];
          return salinan;
        });
        tampilkanToast('Gagal memperbarui status draf. Silakan coba lagi.', { jenis: 'galat' });
      } finally {
        setDrafProsesIds((prev) => {
          const salinan = { ...prev };
          delete salinan[item.id];
          return salinan;
        });
      }
    },
    [drafProsesIds, suntingItem, tampilkanToast],
  );

  const tanganiTerima = useCallback(
    async (item: ItemDto) => {
      await jalankanKeputusanDraf(item, 'confirmed', TEKS_UI.koreksi.toastDiterima);
    },
    [jalankanKeputusanDraf],
  );

  const tanganiTolak = useCallback(
    async (item: ItemDto) => {
      await jalankanKeputusanDraf(item, 'rejected', TEKS_UI.koreksi.toastDitolak);
    },
    [jalankanKeputusanDraf],
  );

  const tanganiSimpanSunting = async (e: React.FormEvent, item: ItemDto) => {
    e.preventDefault();
    await suntingItem.mutateAsync({
      id: item.id,
      data: {
        title: drafJudul,
        kind: drafJenis,
        assignee_name: drafPj.trim() || null,
        due_at: drafTenggat ? `${drafTenggat}T09:00:00.000Z` : null,
      },
    });
    setSedangSuntingId(null);
  };

  const jumlahYakin = daftarDraf.filter((d) => d.confidence >= 0.75 && !d.needs_check).length;

  const jalurHasilSumber = detailSumber?.source.meta.jalurHasil;
  const alasanFallbackSumber = detailSumber?.source.meta.alasanFallback;
  const penjelasanFallback =
    alasanFallbackSumber === 'budget_exhausted'
      ? TEKS_UI.pemeriksaan.alasanKuota
      : alasanFallbackSumber === 'chunk_limit'
        ? TEKS_UI.pemeriksaan.alasanPanjang
        : alasanFallbackSumber === 'auth_error' || alasanFallbackSumber === 'unconfigured'
          ? TEKS_UI.pemeriksaan.alasanBelumSiap
          : TEKS_UI.pemeriksaan.alasanSibuk;

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-[var(--text)]">{TEKS_UI.koreksi.judul}</h1>
              {jalurHasilSumber === 'lanjutan' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-active)] px-2.5 py-0.5 text-xs font-medium text-[var(--text)]">
                  <IkonPemeriksaanLanjutan size={14} />
                  <span>{TEKS_UI.pemeriksaan.lencanaLanjutan}</span>
                </span>
              ) : jalurHasilSumber === 'bawaan' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-2)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                  <IkonMesinBawaan size={14} />
                  <span>{TEKS_UI.pemeriksaan.lencanaBawaan}</span>
                </span>
              ) : jalurHasilSumber === 'fallback_lokal' ? (
                <>
                  <span
                    title={penjelasanFallback}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--warning-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--warning)]"
                  >
                    <IkonModeHemat size={14} />
                    <span>{TEKS_UI.pemeriksaan.lencanaCadanganLokal}</span>
                  </span>
                  {sumberAktifId && projectId ? (
                    <button
                      type="button"
                      disabled={sedangProsesUlang}
                      onClick={() => {
                        void prosesUlangSumber
                          .mutateAsync()
                          .then(() => {
                            tampilkanToast('Sumber dimasukkan ulang ke antrean pemrosesan.');
                          })
                          .catch(() => {
                            tampilkanToast('Gagal memulai proses ulang sumber.', {
                              jenis: 'galat',
                            });
                          });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-50"
                    >
                      <ArrowClockwise
                        size={13}
                        className={sedangProsesUlang ? 'animate-spin' : ''}
                        aria-hidden="true"
                      />
                      <span>
                        {sedangProsesUlang
                          ? TEKS_UI.pemeriksaan.sedangMemprosesUlang
                          : TEKS_UI.pemeriksaan.tombolCobaProsesUlang}
                      </span>
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.koreksi.subjudul}</p>
            {jalurHasilSumber === 'fallback_lokal' ? (
              <p className="mt-1 text-xs text-[var(--text-muted)]">{penjelasanFallback}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {daftarSumber.length > 0 ? (
              <select
                aria-label="Pilih sumber untuk disaring"
                value={sourceId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  void navigasi(
                    val ? `/projects/${projectId}/review/${val}` : `/projects/${projectId}/review`,
                  );
                }}
                className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
              >
                <option value="">{TEKS_UI.koreksi.semuaSumber}</option>
                {daftarSumber.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            ) : null}

            {jumlahYakin > 0 && projectId ? (
              <button
                type="button"
                disabled={aksiMassal.isPending}
                onClick={() => {
                  void aksiMassal.mutateAsync({
                    action: 'accept_confident',
                    project_id: projectId,
                    source_id: sourceId,
                  });
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
              >
                <Check size={16} />
                <span>
                  {TEKS_UI.koreksi.terimaSemuaYakin} ({jumlahYakin})
                </span>
              </button>
            ) : null}
          </div>
        </header>

        {memuatDraf ? (
          <SkeletonMejaKoreksi />
        ) : (
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Panel kiri: naskah sumber bernomor #001 + stabilo bukti */}
            <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:col-span-6">
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  {detailSumber?.source.title ?? TEKS_UI.sumber.lembarSegmenJudul}
                </h2>
                {sumberAktifId ? (
                  <Link
                    to={`/projects/${projectId}/sources/${sumberAktifId}`}
                    className="text-xs font-medium text-[var(--info)] hover:underline"
                  >
                    {TEKS_UI.ruangProyek.bukaDetailSumber}
                  </Link>
                ) : null}
              </div>

              {!detailSumber || detailSumber.segments.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--text-muted)]">
                  {TEKS_UI.sumber.lembarKosong}
                </p>
              ) : (
                <div ref={wadahSegmenRef} className="mt-3 max-h-[620px] space-y-1.5 overflow-y-auto pr-1">
                  {detailSumber.segments.map((seg) => {
                    const sorot = segmenDisorot.get(seg.idx);
                    const adaDrafTerkait = daftarDraf.some((d) =>
                      (d.mentions ?? []).some(
                        (m) => m.source_id === sumberAktifId && m.segment_idx === seg.idx,
                      ),
                    );
                    const kelasSorot =
                      sorot === 'aktif' || sorotSegmenIdx === seg.idx
                        ? 'border-[var(--border-strong)] bg-[var(--highlight-active)] text-[var(--highlight-ink)]'
                        : sorot === 'lain'
                          ? 'border-transparent bg-[var(--highlight)] text-[var(--highlight-ink)]'
                          : 'border-transparent hover:bg-[var(--surface-2)]';

                    return (
                      <div
                        key={seg.id}
                        className={`flex items-start gap-3 rounded-lg border px-2.5 py-2 text-xs leading-relaxed transition-[background-color,border-color] duration-150 ${kelasSorot}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSorotSegmenIdx(seg.idx);
                            const idxCocok = daftarDraf.findIndex((d) =>
                              (d.mentions ?? []).some(
                                (m) => m.source_id === sumberAktifId && m.segment_idx === seg.idx,
                              ),
                            );
                            if (idxCocok >= 0) {
                              setIndeksAktif(idxCocok);
                              const targetDraf = daftarDraf[idxCocok];
                              if (targetDraf) gulirKeKartuDraf(targetDraf.id);
                            }
                          }}
                          className={`flex min-w-0 flex-1 items-start gap-3 border-0 bg-transparent p-0 text-left text-inherit ${adaDrafTerkait ? 'cursor-pointer' : ''}`}
                        >
                          <span className="font-mono-notula shrink-0 text-[11px] font-semibold text-[var(--text-muted)]">
                            #{String(seg.idx).padStart(3, '0')}
                          </span>
                          <span
                            data-segment-id={seg.id}
                            data-source-id={detailSumber.source.id}
                            data-segment-idx={seg.idx}
                            className="min-w-0 flex-1"
                          >
                            {seg.speaker_label ? (
                              <span className="mr-1.5 font-semibold">{seg.speaker_label}:</span>
                            ) : null}
                            <span>{seg.text}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setKandidatSegmen({
                              sourceId: detailSumber.source.id,
                              segmentId: seg.id,
                              segmentIdx: seg.idx,
                              quote: seg.text.slice(0, 200),
                            });
                          }}
                          className="shrink-0 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--text-muted)] transition-[transform,background-color,color] duration-150 hover:bg-[var(--surface-hover)] hover:text-[var(--text)] active:scale-[0.98]"
                        >
                          {TEKS_UI.koreksi.jadikanItemBaris}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Panel kanan: kartu draf & usulan status */}
            <section className="space-y-3 lg:col-span-6">
              {usulanPending.length > 0 ? (
                <div className="space-y-2 rounded-xl border border-[var(--warning)] bg-[var(--warning-soft)] p-3.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--warning)]">
                    {TEKS_UI.koreksi.usulanStatusJudul} ({usulanPending.length})
                  </h2>
                  {usulanPending.map((u) => (
                    <div
                      key={u.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--surface)] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono-notula font-semibold">
                          {u.target_display_code}
                        </span>{' '}
                        <span>{u.target_title}</span>
                        <span className="ml-2 text-[var(--text-muted)]">
                          ({u.proposal_type.replace('_', ' ')})
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void terimaProposal.mutateAsync(u.id)}
                          className="rounded bg-[var(--action)] px-2.5 py-1 font-medium text-[var(--action-contrast)]"
                        >
                          {TEKS_UI.koreksi.setujuiUsulan}
                        </button>
                        <button
                          type="button"
                          onClick={() => void abaikanProposal.mutateAsync(u.id)}
                          className="rounded border border-[var(--border)] px-2.5 py-1"
                        >
                          {TEKS_UI.koreksi.abaikanUsulan}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {daftarDraf.length === 0 ? (
                <div className="notula-konten-masuk rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <ResponStatus
                    status="selesai_koreksi"
                    ukuran="ringkas"
                    tampilkanKode={false}
                    judul={TEKS_UI.koreksi.kosongJudul}
                    deskripsi={TEKS_UI.koreksi.kosongIsi}
                  >
                    <Link
                      to={`/projects/${projectId}/board`}
                      className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98]"
                    >
                      {TEKS_UI.koreksi.lihatPapan}
                    </Link>
                  </ResponStatus>
                </div>
              ) : (
                <div ref={wadahDrafRef} className="space-y-3">
                  {daftarDraf.map((draf, idx) => {
                    const isAktif = idx === indeksAktif;
                    const isKeluar = Boolean(drafKeluarIds[draf.id]);
                    const isProses = Boolean(drafProsesIds[draf.id]);
                    const isSunting = sedangSuntingId === draf.id;
                    const yakin = draf.confidence >= 0.75 && !draf.needs_check;
                    const usulanGabung = usulanPending.find(
                      (u) => u.proposal_type === 'merge' && u.draft_item_id === draf.id,
                    );

                    return (
                      <article
                        key={draf.id}
                        data-draf-id={draf.id}
                        onMouseEnter={() => {
                          setHoverDrafId(draf.id);
                          if (hoverTimerRef.current !== null) {
                            window.clearTimeout(hoverTimerRef.current);
                          }
                          hoverTimerRef.current = window.setTimeout(() => {
                            gulirKeSegmenBukti(draf);
                          }, 220);
                        }}
                        onMouseLeave={() => {
                          setHoverDrafId((prev) => (prev === draf.id ? null : prev));
                          if (hoverTimerRef.current !== null) {
                            window.clearTimeout(hoverTimerRef.current);
                            hoverTimerRef.current = null;
                          }
                        }}
                        className={`relative rounded-xl border bg-[var(--surface)] p-4 transition-[transform,background-color,border-color,box-shadow,opacity] duration-180 ${
                          isKeluar
                            ? 'pointer-events-none translate-x-3 opacity-0'
                            : isAktif
                              ? 'border-[var(--border-strong)] shadow-sm'
                              : 'border-[var(--border)] hover:border-[var(--text-muted)]'
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label={`Pilih draf ${draf.display_code}`}
                          onClick={() => {
                            setIndeksAktif(idx);
                            setSorotSegmenIdx(null);
                            gulirKeSegmenBukti(draf);
                          }}
                          className="absolute inset-0 cursor-pointer rounded-xl border-0 bg-transparent p-0"
                        />
                        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-notula text-xs font-semibold text-[var(--text-muted)]">
                              {draf.display_code}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-xs font-medium">
                              <IkonJenisItem jenis={draf.kind} size={14} />
                              <span>{TEKS_UI.papan.jenisItem[draf.kind]}</span>
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                                yakin
                                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                                  : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                              }`}
                            >
                              {yakin ? TEKS_UI.koreksi.yakin : TEKS_UI.koreksi.perluDicek}
                            </span>
                            {draf.possibly_answered ? (
                              <span className="rounded-md bg-[var(--info-soft)] px-2 py-0.5 text-xs font-medium text-[var(--info)]">
                                {TEKS_UI.koreksi.mungkinTerjawab}
                              </span>
                            ) : null}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isProses}
                              onClick={(e) => {
                                e.stopPropagation();
                                mulaiSunting(draf);
                              }}
                              aria-label={`${TEKS_UI.koreksi.sunting} ${draf.display_code}`}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--text)] transition-[transform,background-color,opacity] duration-150 hover:bg-[var(--surface-hover)] active:scale-[0.98] disabled:opacity-50"
                            >
                              <PencilSimple size={14} />
                              <span>{TEKS_UI.koreksi.sunting}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isProses}
                              onClick={(e) => {
                                e.stopPropagation();
                                void tanganiTolak(draf);
                              }}
                              aria-label={`${TEKS_UI.koreksi.tolak} ${draf.display_code}`}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 text-xs font-medium text-[var(--danger)] transition-[transform,background-color,opacity] duration-150 hover:bg-[var(--danger-soft)] active:scale-[0.98] disabled:opacity-50"
                            >
                              <X size={14} />
                              <span>{TEKS_UI.koreksi.tolak}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isProses}
                              onClick={(e) => {
                                e.stopPropagation();
                                void tanganiTerima(draf);
                              }}
                              aria-label={`${TEKS_UI.koreksi.terima} ${draf.display_code}`}
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--action)] px-3 text-xs font-medium text-[var(--action-contrast)] transition-[transform,background-color,opacity] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98] disabled:opacity-50"
                            >
                              <Check size={14} />
                              <span>{TEKS_UI.koreksi.terima}</span>
                            </button>
                          </div>
                        </div>

                        {isSunting ? (
                          <form
                            onSubmit={(e) => void tanganiSimpanSunting(e, draf)}
                            className="relative z-10 mt-3 space-y-3 border-t border-[var(--border)] pt-3"
                          >
                            <input
                              type="text"
                              value={drafJudul}
                              onChange={(e) => setDrafJudul(e.target.value)}
                              aria-label="Sunting judul draf"
                              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                            />
                            <div className="grid gap-2 sm:grid-cols-3">
                              <select
                                value={drafJenis}
                                onChange={(e) => setDrafJenis(e.target.value as ItemKind)}
                                aria-label="Sunting jenis"
                                className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs text-[var(--text)]"
                              >
                                {JENIS_ITEM.map((j) => (
                                  <option key={j} value={j}>
                                    {TEKS_UI.papan.jenisItem[j]}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                list="daftar-pj-saran"
                                value={drafPj}
                                onChange={(e) => setDrafPj(e.target.value)}
                                placeholder="Nama PJ..."
                                aria-label="Sunting penanggung jawab"
                                className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs text-[var(--text)]"
                              />
                              <input
                                type="date"
                                value={drafTenggat}
                                onChange={(e) => setDrafTenggat(e.target.value)}
                                aria-label="Sunting tanggal tenggat"
                                className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2 text-xs text-[var(--text)]"
                              />
                            </div>
                            <datalist id="daftar-pj-saran">
                              {daftarOrang.map((o) => (
                                <option key={o.id} value={o.display_name} />
                              ))}
                            </datalist>
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                className="rounded-lg bg-[var(--action)] px-3 py-1.5 text-xs font-medium text-[var(--action-contrast)]"
                              >
                                {TEKS_UI.koreksi.simpanSunting}
                              </button>
                              <button
                                type="button"
                                onClick={() => setSedangSuntingId(null)}
                                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
                              >
                                {TEKS_UI.koreksi.batalSunting}
                              </button>
                            </div>
                          </form>
                        ) : (
                          <>
                            <h3 className="pointer-events-none relative z-10 mt-2.5 text-sm font-semibold text-[var(--text)]">
                              {draf.title}
                            </h3>
                            <div className="pointer-events-none relative z-10 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                              <span>
                                PJ:{' '}
                                <strong className="text-[var(--text)]">
                                  {draf.assignee_name ?? TEKS_UI.koreksi.tanpaPj}
                                </strong>
                                {draf.assignee_reason
                                  ? ` (${TEKS_UI.koreksi.alasanPjLabel[draf.assignee_reason] ?? draf.assignee_reason})`
                                  : ''}
                              </span>
                              <span>
                                Tenggat:{' '}
                                <strong className="font-mono-notula text-[var(--text)]">
                                  {draf.due_at
                                    ? draf.due_at.slice(0, 10)
                                    : draf.due_raw
                                      ? `Belum terbaca: "${draf.due_raw}"`
                                      : '-'}
                                </strong>
                              </span>
                            </div>
                            {draf.mentions?.[0] ? (
                              <p className="pointer-events-none relative z-10 mt-2 rounded-lg bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--text-muted)]">
                                "{draf.mentions[0].quote}"
                              </p>
                            ) : null}
                            {usulanGabung ? (
                              <div className="relative z-10 mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--info)] bg-[var(--info-soft)] px-3 py-2 text-xs text-[var(--info)]">
                                <span>
                                  Mirip dengan{' '}
                                  <strong className="font-mono-notula">
                                    {usulanGabung.target_display_code ?? '#NTL'}
                                  </strong>{' '}
                                  di Papan. Gabungkan?
                                </span>
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setGabungAktif({ proposal: usulanGabung, draf });
                                    }}
                                    className="rounded bg-[var(--action)] px-2.5 py-1 font-medium text-[var(--action-contrast)]"
                                  >
                                    Tinjau Gabung
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void abaikanProposal.mutateAsync(usulanGabung.id);
                                    }}
                                    className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[var(--text)]"
                                  >
                                    {TEKS_UI.koreksi.abaikanUsulan}
                                  </button>
                                </div>
                              </div>
                            ) : null}
                          </>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {seleksi ? (
        <button
          type="button"
          style={{ top: `${seleksi.top}px`, left: `${seleksi.left}px` }}
          onClick={() => {
            setKandidatSegmen(seleksi);
            bersihkanSeleksi();
          }}
          className="fixed z-40 rounded-lg border border-[var(--border-strong)] bg-[var(--action)] px-3 py-1.5 text-xs font-medium text-[var(--action-contrast)] shadow-md"
        >
          {TEKS_UI.koreksi.jadikanItemTombol}
        </button>
      ) : null}

      <ModalItemDariSegmen
        kandidat={kandidatSegmen}
        projectId={projectId ?? ''}
        daftarOrang={daftarOrang}
        onTutup={() => setKandidatSegmen(null)}
        onSukses={(pesan) => tampilkanToast(pesan)}
      />

      <ModalTinjauGabung
        proposal={gabungAktif?.proposal ?? null}
        drafBaru={gabungAktif?.draf ?? null}
        onTutup={() => setGabungAktif(null)}
        onSukses={(pesan) => tampilkanToast(pesan)}
      />

      <ToastUndo toast={toast} onTutup={() => setToast(null)} />
    </KerangkaSidebar>
  );
}
