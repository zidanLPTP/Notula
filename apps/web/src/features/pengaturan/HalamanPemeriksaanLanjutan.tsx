import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { ExtractionStrategy, ProcessingMode } from '@notula/shared';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  usePengaturanPemeriksaan,
  useSimpanPengaturanPemeriksaan,
  useStatistikKuota,
} from '../../hooks/usePemeriksaanLanjutan.js';
import { useDaftarProyek } from '../../hooks/useProyek.js';
import { hapusCacheModelAudio } from '../../lib/cache-model-audio.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanPemeriksaanLanjutan() {
  const lokasi = useLocation();
  const isTabKuota = lokasi.pathname === '/settings/usage';
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: settings } = usePengaturanPemeriksaan();
  const { data: usage } = useStatistikKuota();
  const simpanMutasi = useSimpanPengaturanPemeriksaan();

  const [mode, setMode] = useState<ProcessingMode>('off');
  const [strategi, setStrategi] = useState<ExtractionStrategy>('selective');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKeyBaru, setApiKeyBaru] = useState('');
  const [statusCacheSuara, setStatusCacheSuara] = useState<string | null>(null);
  const [anggaran, setAnggaran] = useState('5');
  const [redactPii, setRedactPii] = useState(true);
  const [tersimpan, setTersimpan] = useState(false);

  useEffect(() => {
    if (!settings) return;
    setMode(settings.mode);
    setStrategi(settings.extraction_strategy);
    setBaseUrl(settings.base_url ?? '');
    setModel(settings.model ?? '');
    setAnggaran(String(settings.monthly_budget_usd));
    setRedactPii(settings.redact_pii);
  }, [settings]);

  const tanganiSimpan = async (e: FormEvent) => {
    e.preventDefault();
    setTersimpan(false);
    await simpanMutasi.mutateAsync({
      mode,
      extraction_strategy: strategi,
      base_url: baseUrl.trim() || null,
      model: model.trim() || null,
      ...(apiKeyBaru.trim() ? { api_key: apiKeyBaru.trim() } : {}),
      monthly_budget_usd: Number(anggaran) || 0,
      redact_pii: redactPii,
    });
    setApiKeyBaru('');
    setTersimpan(true);
  };

  const pesanGalat =
    simpanMutasi.error instanceof GalatApi
      ? simpanMutasi.error.message
      : simpanMutasi.error
        ? 'Gagal menyimpan pengaturan.'
        : null;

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
          <form
            onSubmit={(e) => void tanganiSimpan(e)}
            className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                {TEKS_UI.pemeriksaan.judul}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                {TEKS_UI.pemeriksaan.subjudul}
              </p>
            </div>

            {tersimpan ? (
              <p
                role="status"
                className="rounded-lg bg-[var(--success-soft)] px-3 py-2 text-sm text-[var(--success)]"
              >
                {TEKS_UI.pemeriksaan.tersimpan}
              </p>
            ) : null}

            {pesanGalat ? (
              <p
                role="alert"
                className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
              >
                {pesanGalat}
              </p>
            ) : null}

            <div>
              <label htmlFor="proc-mode" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.pemeriksaan.labelMode}
              </label>
              <select
                id="proc-mode"
                value={mode}
                onChange={(e) => {
                  const baru = e.target.value as ProcessingMode;
                  if (mode === 'off' && baru !== 'off') {
                    setStrategi('llm_first');
                  }
                  setMode(baru);
                  setTersimpan(false);
                }}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
              >
                <option value="off">{TEKS_UI.pemeriksaan.opsiOff}</option>
                <option value="local">{TEKS_UI.pemeriksaan.opsiLocal}</option>
                <option value="cloud">{TEKS_UI.pemeriksaan.opsiCloud}</option>
              </select>
            </div>

            {mode !== 'off' ? (
              <>
                <div>
                  <label
                    htmlFor="proc-strategi"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    {TEKS_UI.pemeriksaan.labelStrategi}
                  </label>
                  <select
                    id="proc-strategi"
                    value={strategi}
                    onChange={(e) => {
                      setStrategi(e.target.value as ExtractionStrategy);
                      setTersimpan(false);
                    }}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                  >
                    <option value="llm_first">{TEKS_UI.pemeriksaan.opsiLlmFirst}</option>
                    <option value="selective">{TEKS_UI.pemeriksaan.opsiSelective}</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="proc-url"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    {TEKS_UI.pemeriksaan.labelBaseUrl}
                  </label>
                  <input
                    id="proc-url"
                    type="url"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    placeholder={TEKS_UI.pemeriksaan.placeholderBaseUrl}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="proc-model"
                      className="block text-sm font-medium text-[var(--text)]"
                    >
                      {TEKS_UI.pemeriksaan.labelModel}
                    </label>
                    <input
                      id="proc-model"
                      type="text"
                      value={model}
                      onChange={(e) => setModel(e.target.value)}
                      placeholder={TEKS_UI.pemeriksaan.placeholderModel}
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="proc-budget"
                      className="block text-sm font-medium text-[var(--text)]"
                    >
                      {TEKS_UI.pemeriksaan.labelAnggaran}
                    </label>
                    <input
                      id="proc-budget"
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      value={anggaran}
                      onChange={(e) => setAnggaran(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                    />
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      {TEKS_UI.pemeriksaan.ketAnggaranGratis}
                    </p>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="proc-key"
                    className="block text-sm font-medium text-[var(--text)]"
                  >
                    {TEKS_UI.pemeriksaan.labelKunci}
                  </label>
                  <input
                    id="proc-key"
                    type="password"
                    value={apiKeyBaru}
                    onChange={(e) => setApiKeyBaru(e.target.value)}
                    placeholder={TEKS_UI.pemeriksaan.placeholderKunciBaru}
                    className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm text-[var(--text)]"
                  />
                  {settings?.has_api_key ? (
                    <p className="mt-1 text-xs text-[var(--success)]">
                      {TEKS_UI.pemeriksaan.kunciSudahTersimpan}
                    </p>
                  ) : null}
                </div>

                <label className="flex items-center gap-2 text-sm text-[var(--text)]">
                  <input
                    type="checkbox"
                    checked={redactPii}
                    onChange={(e) => setRedactPii(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--border)]"
                  />
                  <span>{TEKS_UI.pemeriksaan.labelSensorPii}</span>
                </label>
              </>
            ) : null}

            <button
              type="submit"
              disabled={simpanMutasi.isPending}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
            >
              {TEKS_UI.pemeriksaan.tombolSimpan}
            </button>

            <div className="border-t border-[var(--border)] pt-4">
              <h2 className="text-sm font-semibold text-[var(--text)]">
                {TEKS_UI.pemeriksaan.judulCacheSuara}
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {TEKS_UI.pemeriksaan.ketCacheSuara}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void hapusCacheModelAudio().then(() => {
                      setStatusCacheSuara(TEKS_UI.pemeriksaan.cacheSuaraTerhapus);
                    });
                  }}
                  className="inline-flex min-h-[38px] items-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-hover)]"
                >
                  {TEKS_UI.pemeriksaan.tombolBersihkanCacheSuara}
                </button>
                {statusCacheSuara ? (
                  <span role="status" className="text-xs text-[var(--success)]">
                    {statusCacheSuara}
                  </span>
                ) : null}
              </div>
            </div>
          </form>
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
