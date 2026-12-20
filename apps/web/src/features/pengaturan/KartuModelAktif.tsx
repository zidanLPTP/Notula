import { useState, type FormEvent } from 'react';
import {
  MAKS_PENYEDIA_PEMERIKSAAN,
  type HasilTesPenyediaDto,
  type PenyediaPemeriksaanDto,
} from '@notula/shared';
import {
  useDaftarPenyedia,
  useHapusPenyedia,
  usePengaturanPemeriksaan,
  useResetPenyedia,
  useSimpanPengaturanPemeriksaan,
  useTambahPenyedia,
  useTesPenyedia,
  useUbahPenyedia,
} from '../../hooks/usePemeriksaanLanjutan.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

function labelSlot(slot: number): string {
  if (slot === 1) return TEKS_UI.pemeriksaan.slotUtama;
  if (slot === 2) return TEKS_UI.pemeriksaan.slotCadangan1;
  return TEKS_UI.pemeriksaan.slotCadangan2;
}

function lencanaStatus(item: PenyediaPemeriksaanDto): { teks: string; kelas: string } {
  if (!item.is_enabled) {
    return {
      teks: TEKS_UI.pemeriksaan.statusDijeda,
      kelas: 'bg-[var(--surface-2)] text-[var(--text-muted)]',
    };
  }
  if (item.status === 'disabled') {
    return {
      teks: TEKS_UI.pemeriksaan.statusNonaktif,
      kelas: 'bg-[var(--danger-soft)] text-[var(--danger)]',
    };
  }
  if (item.status === 'cooldown') {
    return {
      teks: TEKS_UI.pemeriksaan.statusCooldown,
      kelas: 'bg-[var(--warning-soft)] text-[var(--warning)]',
    };
  }
  return {
    teks: TEKS_UI.pemeriksaan.statusAktif,
    kelas: 'bg-[var(--success-soft)] text-[var(--success)]',
  };
}

export function KartuModelAktif() {
  const { data: providers = [] } = useDaftarPenyedia();
  const { data: settings } = usePengaturanPemeriksaan();
  const simpanPengaturan = useSimpanPengaturanPemeriksaan();
  const tambahMutasi = useTambahPenyedia();
  const ubahMutasi = useUbahPenyedia();
  const hapusMutasi = useHapusPenyedia();
  const resetMutasi = useResetPenyedia();
  const tesMutasi = useTesPenyedia();

  const [formTerbuka, setFormTerbuka] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [label, setLabel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [modeKuota, setModeKuota] = useState<'free' | 'paid'>('free');
  const [batasUsd, setBatasUsd] = useState('5');
  const [pesanGalat, setPesanGalat] = useState<string | null>(null);
  const [hasilTes, setHasilTes] = useState<Record<string, HasilTesPenyediaDto>>({});
  const [mengujiId, setMengujiId] = useState<string | null>(null);

  const bukaTambah = () => {
    setEditId(null);
    setLabel('');
    setBaseUrl('');
    setModel('');
    setApiKey('');
    const budgetSaatIni = settings?.monthly_budget_usd ?? 0;
    setModeKuota(budgetSaatIni > 0 ? 'paid' : 'free');
    setBatasUsd(budgetSaatIni > 0 ? String(budgetSaatIni) : '5');
    setPesanGalat(null);
    setFormTerbuka(true);
  };

  const bukaUbah = (p: PenyediaPemeriksaanDto) => {
    setEditId(p.id);
    setLabel(p.label);
    setBaseUrl(p.base_url);
    setModel(p.model);
    setApiKey('');
    const budgetSaatIni = settings?.monthly_budget_usd ?? 0;
    setModeKuota(budgetSaatIni > 0 ? 'paid' : 'free');
    setBatasUsd(budgetSaatIni > 0 ? String(budgetSaatIni) : '5');
    setPesanGalat(null);
    setFormTerbuka(true);
  };

  const tutupForm = () => {
    setFormTerbuka(false);
    setEditId(null);
    setPesanGalat(null);
  };

  const tanganiSimpan = async (e: FormEvent) => {
    e.preventDefault();
    setPesanGalat(null);
    try {
      if (editId) {
        await ubahMutasi.mutateAsync({
          id: editId,
          masukan: {
            label: label.trim() || undefined,
            base_url: baseUrl.trim(),
            model: model.trim(),
            ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
          },
        });
      } else {
        await tambahMutasi.mutateAsync({
          label: label.trim() || undefined,
          base_url: baseUrl.trim(),
          model: model.trim(),
          is_enabled: true,
          ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
        });
      }
      const budgetBaru = modeKuota === 'free' ? 0 : Math.max(0.5, Number(batasUsd) || 0);
      await simpanPengaturan.mutateAsync({
        mode: settings?.mode && settings.mode !== 'off' ? settings.mode : 'cloud',
        extraction_strategy: settings?.extraction_strategy ?? 'llm_first',
        monthly_budget_usd: budgetBaru,
        redact_pii: settings?.redact_pii ?? true,
      });
      tutupForm();
    } catch (err) {
      setPesanGalat(err instanceof GalatApi ? err.message : 'Gagal menyimpan model.');
    }
  };

  const tanganiTes = async (id: string) => {
    setMengujiId(id);
    setPesanGalat(null);
    try {
      const hasil = await tesMutasi.mutateAsync(id);
      setHasilTes((prev) => ({ ...prev, [id]: hasil }));
    } catch (err) {
      setPesanGalat(err instanceof GalatApi ? err.message : 'Gagal menguji koneksi model.');
    } finally {
      setMengujiId(null);
    }
  };

  const slotPenuh = providers.length >= MAKS_PENYEDIA_PEMERIKSAAN;
  const sedangSimpan = tambahMutasi.isPending || ubahMutasi.isPending;

  return (
    <section className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text)]">
            {TEKS_UI.pemeriksaan.judulModelAktif} ({providers.length}/{MAKS_PENYEDIA_PEMERIKSAAN})
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            {TEKS_UI.pemeriksaan.ketModelAktif}
          </p>
        </div>
        <button
          type="button"
          onClick={bukaTambah}
          disabled={slotPenuh}
          className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 text-sm font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          + {TEKS_UI.pemeriksaan.tombolTambahModel}
        </button>
      </div>

      {pesanGalat ? (
        <p
          role="alert"
          className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
        >
          {pesanGalat}
        </p>
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        {[1, 2, 3].map((slot) => {
          const item = providers.find((p) => p.slot === slot);
          if (!item) {
            return (
              <div
                key={slot}
                className="flex min-h-[140px] flex-col items-center justify-center rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface-2)] p-4 text-center"
              >
                <span className="text-xs font-medium text-[var(--text-muted)]">
                  {labelSlot(slot)}
                </span>
                <span className="mt-1 text-xs text-[var(--text-subtle)]">
                  {TEKS_UI.pemeriksaan.slotKosong}
                </span>
              </div>
            );
          }

          const badge = lencanaStatus(item);
          const tes = hasilTes[item.id];
          const bisaReset = item.status !== 'active' || !item.is_enabled;

          return (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[var(--text-muted)]">
                    {labelSlot(slot)}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.kelas}`}>
                    {badge.teks}
                  </span>
                </div>
                <p className="truncate text-sm font-semibold text-[var(--text)]">{item.label}</p>
                <p className="truncate text-xs text-[var(--text-muted)]" title={item.model}>
                  {item.model}
                </p>
                <p className="truncate text-[11px] text-[var(--text-subtle)]" title={item.base_url}>
                  {item.base_url}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {(settings?.monthly_budget_usd ?? 0) === 0
                    ? TEKS_UI.pemeriksaan.tagGratis
                    : `${TEKS_UI.pemeriksaan.tagBatasUsd}: $${settings?.monthly_budget_usd}/bln`}
                </p>
                {item.last_error_message && item.status !== 'active' ? (
                  <p className="rounded bg-[var(--danger-soft)] px-2 py-1 text-[11px] leading-snug text-[var(--danger)]">
                    {item.last_error_message}
                  </p>
                ) : null}
                {tes ? (
                  <p
                    className={`rounded px-2 py-1 text-[11px] leading-snug ${
                      tes.ok
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    }`}
                  >
                    {tes.message} ({Math.round(tes.latency_ms)} ms)
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-2.5">
                <button
                  type="button"
                  disabled={mengujiId === item.id}
                  onClick={() => void tanganiTes(item.id)}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text)] hover:bg-[var(--surface-hover)] disabled:opacity-50"
                >
                  {mengujiId === item.id
                    ? TEKS_UI.pemeriksaan.tombolMenguji
                    : TEKS_UI.pemeriksaan.tombolTesKoneksi}
                </button>
                {bisaReset ? (
                  <button
                    type="button"
                    onClick={() => void resetMutasi.mutateAsync(item.id)}
                    className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--success)] hover:bg-[var(--surface-hover)]"
                  >
                    {TEKS_UI.pemeriksaan.tombolAktifkanUlang}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void ubahMutasi.mutateAsync({
                        id: item.id,
                        masukan: { is_enabled: false },
                      })
                    }
                    className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                  >
                    {TEKS_UI.pemeriksaan.tombolJeda}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => bukaUbah(item)}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                >
                  {TEKS_UI.pemeriksaan.tombolUbah}
                </button>
                <button
                  type="button"
                  onClick={() => void hapusMutasi.mutateAsync(item.id)}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                >
                  {TEKS_UI.pemeriksaan.tombolHapus}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {formTerbuka ? (
        <form
          onSubmit={(e) => void tanganiSimpan(e)}
          className="space-y-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-2)] p-4"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prov-label" className="block text-xs font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelNamaModelKartu}
              </label>
              <input
                id="prov-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={TEKS_UI.pemeriksaan.placeholderLabelModel}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </div>
            <div>
              <label htmlFor="prov-model" className="block text-xs font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelModel}
              </label>
              <input
                id="prov-model"
                type="text"
                required
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={TEKS_UI.pemeriksaan.placeholderModel}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prov-url" className="block text-xs font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelBaseUrl}
              </label>
              <input
                id="prov-url"
                type="url"
                required
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={TEKS_UI.pemeriksaan.placeholderBaseUrl}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </div>
            <div>
              <label htmlFor="prov-key" className="block text-xs font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelKunciModel}
              </label>
              <input
                id="prov-key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  editId
                    ? TEKS_UI.pemeriksaan.placeholderKunciModelBaru
                    : TEKS_UI.pemeriksaan.placeholderKunciBaru
                }
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="prov-kuota" className="block text-xs font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelJenisKuota}
              </label>
              <select
                id="prov-kuota"
                value={modeKuota}
                onChange={(e) => setModeKuota(e.target.value as 'free' | 'paid')}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              >
                <option value="free">{TEKS_UI.pemeriksaan.opsiKuotaGratis}</option>
                <option value="paid">{TEKS_UI.pemeriksaan.opsiKuotaBerbayar}</option>
              </select>
            </div>
            {modeKuota === 'paid' ? (
              <div>
                <label
                  htmlFor="prov-budget"
                  className="block text-xs font-medium text-[var(--text)]"
                >
                  {TEKS_UI.pemeriksaan.labelBatasModelUsd}
                </label>
                <input
                  id="prov-budget"
                  type="number"
                  min="0.5"
                  max="500"
                  step="0.5"
                  value={batasUsd}
                  onChange={(e) => setBatasUsd(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              disabled={sedangSimpan}
              className="inline-flex min-h-[36px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-50"
            >
              {TEKS_UI.pemeriksaan.tombolSimpanModel}
            </button>
            <button
              type="button"
              onClick={tutupForm}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.pemeriksaan.tombolBatal}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
