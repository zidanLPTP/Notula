import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CircleNotch, UploadSimple, WarningCircle } from '@phosphor-icons/react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BATAS_UKURAN_TEKS_BYTE,
  BATAS_UKURAN_TEKS_KB,
  EKSTENSI_AUDIO_DIIZINKAN,
  type MetaAudioMasukan,
  type RetentionPolicy,
} from '@notula/shared';
import { AnimasiLottie } from '../../components/AnimasiLottie.js';
import {
  IkonMesinBawaan,
  IkonPemeriksaanLanjutan,
  IkonSumberAudio,
  IkonSumberChat,
  IkonSumberDokumen,
} from '../../components/ikon/IkonNotula.js';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import {
  useDaftarPenyedia,
  usePengaturanPemeriksaan,
} from '../../hooks/usePemeriksaanLanjutan.js';
import { useBuatSumber } from '../../hooks/useSumber.js';
import { GalatApi } from '../../lib/klien-api.js';
import { adapterSttEksternal } from '../../lib/stt-eksternal.js';
import { adapterSttBawaan } from '../../lib/stt-mock.js';
import { adapterSttPerangkat } from '../../lib/stt-whisper-wasm.js';
import { TEKS_UI } from '../../strings/id.js';

type TabModalitas = 'text' | 'audio';

function formatBytesSingkat(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function HalamanTambahSumber() {
  const { id: projectId = '' } = useParams();
  const navigasi = useNavigate();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: pengaturanPemeriksaan } = usePengaturanPemeriksaan();
  const { data: daftarPenyedia = [] } = useDaftarPenyedia();
  const buatSumber = useBuatSumber(projectId);
  const [pilihanMesin, setPilihanMesin] = useState<'lanjutan' | 'lokal'>('lanjutan');
  const penyediaSiap = daftarPenyedia.filter((p) => p.is_enabled && p.status !== 'disabled');
  const bisaPilihMesin =
    penyediaSiap.length > 0 ||
    Boolean(pengaturanPemeriksaan && pengaturanPemeriksaan.mode !== 'off');

  const [tabAktif, setTabAktif] = useState<TabModalitas>('text');
  const [judul, setJudul] = useState('');
  const [tanggalKejadian, setTanggalKejadian] = useState('');
  const [retensi, setRetensi] = useState<RetentionPolicy>('keep');

  // State tab Teks
  const [teksMentah, setTeksMentah] = useState('');
  const [galatLokal, setGalatLokal] = useState<string | null>(null);

  // State tab Audio & Pratinjau Transkrip
  const [modeTranskripsi, setModeTranskripsi] = useState<'perangkat' | 'eksternal'>('perangkat');
  const [catatanPribadi, setCatatanPribadi] = useState(false);
  const [sedangTranskripsi, setSedangTranskripsi] = useState(false);
  const [persenProgres, setPersenProgres] = useState(0);
  const [teksProgres, setTeksProgres] = useState('');
  const [pratinjauTranskrip, setPratinjauTranskrip] = useState<string | null>(null);
  const [pratinjauAdaPembicara, setPratinjauAdaPembicara] = useState(false);
  const [metaAudio, setMetaAudio] = useState<MetaAudioMasukan | undefined>(undefined);
  const pembatalRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      pembatalRef.current?.abort();
    };
  }, []);

  const bacaBerkasTeks = async (e: ChangeEvent<HTMLInputElement>) => {
    setGalatLokal(null);
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    if (berkas.size > BATAS_UKURAN_TEKS_BYTE) {
      setGalatLokal(`Ukuran berkas melebihi batas maksimal ${BATAS_UKURAN_TEKS_KB} KB.`);
      e.target.value = '';
      return;
    }

    const isi = await berkas.text();
    if (new TextEncoder().encode(isi).length > BATAS_UKURAN_TEKS_BYTE) {
      setGalatLokal(`Isi berkas melebihi batas maksimal ${BATAS_UKURAN_TEKS_KB} KB.`);
      return;
    }

    setTeksMentah(isi);
    if (!judul.trim()) {
      setJudul(berkas.name.replace(/\.[^.]+$/, ''));
    }
  };

  const tanganiUnggahAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    setGalatLokal(null);
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    pembatalRef.current?.abort();
    const controller = new AbortController();
    pembatalRef.current = controller;

    setSedangTranskripsi(true);
    setPersenProgres(10);
    setTeksProgres(TEKS_UI.sumber.progresCekBerkas);

    const adapterAktif =
      modeTranskripsi === 'eksternal' ? adapterSttEksternal : adapterSttPerangkat;

    try {
      const hasil = await adapterAktif.transkripsiAudio(berkas, {
        bahasa: 'id',
        signal: controller.signal,
        onProgress: (persen, ket) => {
          setPersenProgres(persen);
          setTeksProgres(ket);
        },
      });
      const ekstensiCocok = EKSTENSI_AUDIO_DIIZINKAN.find((eks) =>
        berkas.name.toLowerCase().endsWith(eks),
      );
      setMetaAudio({
        file_name: berkas.name,
        size_bytes: berkas.size,
        ...(ekstensiCocok ? { extension: ekstensiCocok } : {}),
        duration_ms: hasil.duration_ms ?? null,
        adapter: adapterAktif.nama,
      });
      setPratinjauTranskrip(hasil.raw_text);
      setPratinjauAdaPembicara(hasil.has_speakers);
      if (!judul.trim()) {
        setJudul(berkas.name.replace(/\.[^.]+$/, ''));
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setGalatLokal('Proses transkripsi dibatalkan.');
      } else {
        setGalatLokal(err instanceof Error ? err.message : 'Gagal memproses berkas rekaman.');
      }
    } finally {
      if (pembatalRef.current === controller) {
        pembatalRef.current = null;
      }
      setSedangTranskripsi(false);
    }
  };

  const tanganiMuatSubtitelAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    setGalatLokal(null);
    const berkas = e.target.files?.[0];
    if (!berkas) return;

    if (berkas.size > BATAS_UKURAN_TEKS_BYTE) {
      setGalatLokal(`Ukuran berkas transkrip melebihi batas maksimal ${BATAS_UKURAN_TEKS_KB} KB.`);
      e.target.value = '';
      return;
    }

    const isi = await berkas.text();
    const hasil = adapterSttBawaan.imporTranskrip(berkas.name, isi);
    setMetaAudio(undefined);
    setPratinjauTranskrip(hasil.raw_text);
    setPratinjauAdaPembicara(hasil.has_speakers);
    if (!judul.trim()) {
      setJudul(berkas.name.replace(/\.[^.]+$/, ''));
    }
  };

  const kirimTeks = async (e: FormEvent) => {
    e.preventDefault();
    setGalatLokal(null);
    if (judul.trim().length < 2) {
      setGalatLokal('Judul sumber minimal 2 karakter.');
      return;
    }
    if (!teksMentah.trim()) {
      setGalatLokal('Isi percakapan atau catatan tidak boleh kosong.');
      return;
    }

    try {
      const hasil = await buatSumber.mutateAsync({
        type: 'text',
        title: judul.trim(),
        occurred_at: tanggalKejadian ? tanggalKejadian : null,
        raw_text: teksMentah,
        retention: retensi,
        single_speaker_owner: false,
        ...(bisaPilihMesin ? { pilihanMesin } : {}),
      });
      void navigasi(`/projects/${projectId}/sources/${hasil.source.id}`, {
        replace: true,
        state: { duplicateWarning: hasil.duplicate_warning },
      });
    } catch {
      // Galat API ditampilkan dari mutasi.
    }
  };

  const kirimAudioPratinjau = async (e: FormEvent) => {
    e.preventDefault();
    setGalatLokal(null);
    if (judul.trim().length < 2) {
      setGalatLokal('Judul sumber minimal 2 karakter.');
      return;
    }
    if (!pratinjauTranskrip || !pratinjauTranskrip.trim()) {
      setGalatLokal('Transkrip pratinjau tidak boleh kosong.');
      return;
    }

    try {
      const hasil = await buatSumber.mutateAsync({
        type: 'audio',
        title: judul.trim(),
        occurred_at: tanggalKejadian ? tanggalKejadian : null,
        raw_text: pratinjauTranskrip,
        retention: retensi,
        single_speaker_owner: catatanPribadi,
        audio_meta: metaAudio,
        ...(bisaPilihMesin ? { pilihanMesin } : {}),
      });
      void navigasi(`/projects/${projectId}/sources/${hasil.source.id}`, {
        replace: true,
        state: { duplicateWarning: hasil.duplicate_warning },
      });
    } catch {
      // Galat API ditampilkan dari mutasi.
    }
  };

  const pesanGalat =
    galatLokal ??
    (buatSumber.error instanceof GalatApi
      ? buatSumber.error.message
      : buatSumber.error
        ? 'Gagal menyimpan sumber ke proyek.'
        : null);

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek ?? null}>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="border-b border-[var(--border)] pb-4">
          <Link
            to={`/projects/${projectId}`}
            className="text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            {TEKS_UI.sumber.detailJudulKembali}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.sumber.judulHalamanTambah}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{TEKS_UI.sumber.subjudulTambah}</p>
        </div>

        {/* 2 Tab Modalitas Saja (Teks & Audio) tanpa pilihan format chat manual */}
        <div
          role="tablist"
          aria-label="Pilihan jalur masukan sumber"
          className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1.5"
        >
          <button
            type="button"
            role="tab"
            id="tab-sumber-teks"
            aria-selected={tabAktif === 'text'}
            onClick={() => {
              setTabAktif('text');
              setGalatLokal(null);
            }}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition ${
              tabAktif === 'text'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <IkonSumberChat size={18} />
            <span>{TEKS_UI.sumber.tabTeks}</span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-sumber-audio"
            aria-selected={tabAktif === 'audio'}
            onClick={() => {
              setTabAktif('audio');
              setGalatLokal(null);
            }}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition ${
              tabAktif === 'audio'
                ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]'
            }`}
          >
            <IkonSumberAudio size={18} />
            <span>{TEKS_UI.sumber.tabAudio}</span>
          </button>
        </div>

        {pesanGalat ? (
          <div
            role="alert"
            className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
          >
            {pesanGalat}
          </div>
        ) : null}

        {/* Field metadata umum */}
        <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div>
            <label htmlFor="sumber-judul" className="block text-sm font-medium text-[var(--text)]">
              {TEKS_UI.sumber.labelJudul}
            </label>
            <input
              id="sumber-judul"
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder={
                tabAktif === 'text'
                  ? TEKS_UI.sumber.placeholderJudulTeks
                  : TEKS_UI.sumber.placeholderJudulAudio
              }
              className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sumber-tanggal"
                className="block text-sm font-medium text-[var(--text)]"
              >
                {TEKS_UI.sumber.labelTanggalKejadian}
              </label>
              <input
                id="sumber-tanggal"
                type="date"
                aria-describedby="sumber-tanggal-bantuan"
                value={tanggalKejadian}
                onChange={(e) => setTanggalKejadian(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              />
              <p
                id="sumber-tanggal-bantuan"
                className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]"
              >
                {TEKS_UI.sumber.bantuanTanggalKejadian}
              </p>
            </div>

            <div>
              <label
                htmlFor="sumber-retensi"
                className="block text-sm font-medium text-[var(--text)]"
              >
                {TEKS_UI.sumber.labelRetensi}
              </label>
              <select
                id="sumber-retensi"
                value={retensi}
                onChange={(e) => setRetensi(e.target.value as RetentionPolicy)}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
              >
                <option value="keep">{TEKS_UI.sumber.opsiRetensi.keep}</option>
                <option value="7d">{TEKS_UI.sumber.opsiRetensi['7d']}</option>
                <option value="30d">{TEKS_UI.sumber.opsiRetensi['30d']}</option>
                <option value="delete_after_processing">
                  {TEKS_UI.sumber.opsiRetensi.delete_after_processing}
                </option>
              </select>
            </div>
          </div>

          {bisaPilihMesin ? (
            <div>
              <p className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.sumber.labelPilihanMesin}
              </p>
              <div
                role="radiogroup"
                aria-label={TEKS_UI.sumber.labelPilihanMesin}
                className="mt-1.5 grid gap-2 sm:grid-cols-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={pilihanMesin === 'lanjutan'}
                  onClick={() => setPilihanMesin('lanjutan')}
                  className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                    pilihanMesin === 'lanjutan'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <IkonPemeriksaanLanjutan size={16} />
                  <span>{TEKS_UI.sumber.opsiMesinLanjutan}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={pilihanMesin === 'lokal'}
                  onClick={() => setPilihanMesin('lokal')}
                  className={`flex min-h-[40px] items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                    pilihanMesin === 'lokal'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <IkonMesinBawaan size={16} />
                  <span>{TEKS_UI.sumber.opsiMesinLokal}</span>
                </button>
              </div>
              {pilihanMesin === 'lanjutan' && penyediaSiap.length > 0 ? (
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  Urutan model aktif:{' '}
                  <span className="font-medium text-[var(--text)]">
                    {penyediaSiap.map((p) => p.label || p.model).join(' -> ')}
                  </span>
                </p>
              ) : null}
            </div>
          ) : null}

          {tabAktif === 'text' ? (
            <form
              onSubmit={(e) => void kirimTeks(e)}
              role="tabpanel"
              aria-labelledby="tab-sumber-teks"
              className="space-y-4 border-t border-[var(--border)] pt-4"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="sumber-isi-teks"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    {TEKS_UI.sumber.labelTeksMentah}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]">
                    <IkonSumberDokumen size={14} />
                    <span>{TEKS_UI.sumber.labelUnggahBerkasTeks}</span>
                    <input
                      type="file"
                      accept=".txt,.srt,.vtt,text/plain"
                      onChange={(e) => void bacaBerkasTeks(e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                <textarea
                  id="sumber-isi-teks"
                  rows={10}
                  value={teksMentah}
                  onChange={(e) => setTeksMentah(e.target.value)}
                  placeholder={TEKS_UI.sumber.placeholderTeksMentah}
                  className="mt-2 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)] placeholder:text-[var(--text-muted)]"
                />
                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {TEKS_UI.sumber.petunjukPenandaPercakapan}
                </p>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={buatSumber.isPending}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color,opacity] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98] disabled:opacity-60"
                >
                  {buatSumber.isPending ? (
                    <>
                      <CircleNotch size={16} className="notula-spinner" aria-hidden="true" />
                      <span>{TEKS_UI.sumber.sedangMenyimpan}</span>
                    </>
                  ) : (
                    TEKS_UI.sumber.tombolSimpanTeks
                  )}
                </button>
              </div>
            </form>
          ) : (
            <div
              role="tabpanel"
              aria-labelledby="tab-sumber-audio"
              className="space-y-4 border-t border-[var(--border)] pt-4"
            >
              {/* Peringatan izin perekaman suara (UU PDP) wajib tampil eksplisit */}
              <div
                role="note"
                className="flex items-start gap-3 rounded-lg border border-[var(--warning)] bg-[var(--warning-soft)] p-3.5 text-sm text-[var(--warning)]"
              >
                <WarningCircle size={20} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium leading-snug">
                    {TEKS_UI.sumber.peringatanPrivasiAudio}
                  </p>
                  <Link to="/privacy" className="mt-1 inline-block text-xs underline">
                    {TEKS_UI.sumber.tautanPrivasiAudio}
                  </Link>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm font-medium text-[var(--text)]">
                  {TEKS_UI.sumber.modeTranskripsiLabel}
                </span>
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setModeTranskripsi('perangkat')}
                    className={`rounded-lg border p-3 text-left transition ${
                      modeTranskripsi === 'perangkat'
                        ? 'border-[var(--action)] bg-[var(--surface-active)]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span className="block text-sm font-medium text-[var(--text)]">
                      {TEKS_UI.sumber.modePerangkat}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                      {TEKS_UI.sumber.modePerangkatKet}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeTranskripsi('eksternal')}
                    className={`rounded-lg border p-3 text-left transition ${
                      modeTranskripsi === 'eksternal'
                        ? 'border-[var(--action)] bg-[var(--surface-active)]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span className="block text-sm font-medium text-[var(--text)]">
                      {TEKS_UI.sumber.modeEksternal}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                      {TEKS_UI.sumber.modeEksternalKet}
                    </span>
                  </button>
                </div>
              </div>

              <label
                htmlFor="sumber-catatan-pribadi"
                className="flex items-start gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3.5 text-sm"
              >
                <input
                  id="sumber-catatan-pribadi"
                  type="checkbox"
                  checked={catatanPribadi}
                  onChange={(e) => setCatatanPribadi(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-[var(--border)]"
                />
                <span>
                  <span className="block font-medium text-[var(--text)]">
                    {TEKS_UI.sumber.labelCatatanPribadi}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
                    {TEKS_UI.sumber.petunjukCatatanPribadi}
                  </span>
                </span>
              </label>

              {sedangTranskripsi ? (
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-6 text-center">
                  <AnimasiLottie jenis="catatan" label={teksProgres} ukuran={72} />
                  <p className="mt-3 text-sm font-medium text-[var(--text)]">{teksProgres}</p>
                  <div className="mx-auto mt-3 h-2 max-w-xs overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className="h-full bg-[var(--action)] transition-all"
                      style={{ width: `${persenProgres}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => pembatalRef.current?.abort()}
                    className="mt-4 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                  >
                    {TEKS_UI.sumber.batalkanTranskripsi}
                  </button>
                </div>
              ) : pratinjauTranskrip === null ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-2)] p-4 text-center hover:bg-[var(--surface-hover)]">
                    <UploadSimple size={22} className="text-[var(--text)]" />
                    <span className="mt-2 text-sm font-medium text-[var(--text)]">
                      {TEKS_UI.sumber.tabAudioKet}
                    </span>
                    <span className="mt-1 text-xs text-[var(--text-muted)]">
                      {TEKS_UI.sumber.labelUnggahAudio}
                    </span>
                    <input
                      type="file"
                      aria-label={TEKS_UI.sumber.labelUnggahAudio}
                      accept=".mp3,.wav,.m4a,.ogg,.webm,audio/*"
                      onChange={(e) => void tanganiUnggahAudio(e)}
                      className="sr-only"
                    />
                  </label>

                  <label className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-4 text-center hover:bg-[var(--surface-hover)]">
                    <IkonSumberDokumen size={22} className="text-[var(--text-muted)]" />
                    <span className="mt-2 text-sm font-medium text-[var(--text)]">
                      {TEKS_UI.sumber.labelUnggahSubtitelAudio}
                    </span>
                    <span className="mt-1 text-xs text-[var(--text-muted)]">
                      Format .srt atau .vtt
                    </span>
                    <input
                      type="file"
                      aria-label={TEKS_UI.sumber.labelUnggahSubtitelAudio}
                      accept=".srt,.vtt"
                      onChange={(e) => void tanganiMuatSubtitelAudio(e)}
                      className="sr-only"
                    />
                  </label>
                </div>
              ) : (
                <form onSubmit={(e) => void kirimAudioPratinjau(e)} className="space-y-4">
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-base font-semibold text-[var(--text)]">
                          {TEKS_UI.sumber.judulPratinjauTranskrip}
                        </h2>
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {TEKS_UI.sumber.subjudulPratinjauTranskrip}
                        </p>
                      </div>
                      {metaAudio ? (
                        <span className="font-mono-notula rounded bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--text-muted)]">
                          {metaAudio.file_name} ({formatBytesSingkat(metaAudio.size_bytes)})
                        </span>
                      ) : null}
                    </div>

                    {!pratinjauAdaPembicara && !catatanPribadi ? (
                      <p className="mt-3 rounded bg-[var(--info-soft)] px-3 py-2 text-xs text-[var(--info)]">
                        {TEKS_UI.sumber.infoTanpaPembicara}
                      </p>
                    ) : null}

                    <label
                      htmlFor="sumber-pratinjau-transkrip"
                      className="mt-3 block text-xs font-medium text-[var(--text-muted)]"
                    >
                      {TEKS_UI.sumber.judulPratinjauTranskrip}
                    </label>
                    <textarea
                      id="sumber-pratinjau-transkrip"
                      rows={9}
                      value={pratinjauTranskrip}
                      onChange={(e) => setPratinjauTranskrip(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm leading-relaxed text-[var(--text)]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPratinjauTranskrip(null);
                        setMetaAudio(undefined);
                      }}
                      className="inline-flex min-h-[42px] items-center rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                    >
                      {TEKS_UI.sumber.tombolUlangUnggahAudio}
                    </button>

                    <button
                      type="submit"
                      disabled={buatSumber.isPending}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] transition-[transform,background-color,opacity] duration-150 hover:bg-[var(--action-hover)] active:scale-[0.98] disabled:opacity-60"
                    >
                      {buatSumber.isPending ? (
                        <>
                          <CircleNotch size={16} className="notula-spinner" aria-hidden="true" />
                          <span>{TEKS_UI.sumber.sedangMenyimpan}</span>
                        </>
                      ) : (
                        TEKS_UI.sumber.tombolLanjutEkstrak
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </KerangkaSidebar>
  );
}
