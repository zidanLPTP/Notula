import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  KATEGORI_PROYEK,
  WARNA_PROYEK,
  skemaBuatProyek,
  type KategoriProyek,
  type MasukanBuatProyek,
  type WarnaProyek,
} from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';
import { PenandaProyek } from './PenandaProyek.js';

type MasukanFormulirProyek = {
  name: string;
  focus_summary: string;
  category: KategoriProyek;
  color: WarnaProyek;
  start_date?: string | null;
  end_date?: string | null;
};

export function FormProyekRingkas({
  sedangMengirim,
  pesanGalat,
  onSimpan,
  aksiSekunder,
}: {
  sedangMengirim: boolean;
  pesanGalat?: string | null;
  onSimpan: (data: MasukanBuatProyek) => Promise<void> | void;
  aksiSekunder?: React.ReactNode;
}) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<MasukanFormulirProyek>({
    resolver: zodResolver(skemaBuatProyek) as never,
    defaultValues: {
      name: '',
      focus_summary: '',
      category: 'lainnya',
      color: 'batu',
      start_date: null,
      end_date: null,
    },
  });

  const warnaDipilih = watch('color');

  const kirimBersih = (data: MasukanFormulirProyek) => {
    return onSimpan({
      name: data.name,
      focus_summary: data.focus_summary,
      category: data.category,
      color: data.color,
      start_date: data.start_date ? data.start_date : null,
      end_date: data.end_date ? data.end_date : null,
    });
  };

  return (
    <form onSubmit={handleSubmit(kirimBersih)} className="space-y-4">
      {pesanGalat ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
        >
          {pesanGalat}
        </div>
      ) : null}

      <div>
        <label htmlFor="proyek-nama" className="block text-sm font-medium text-[var(--text)]">
          {TEKS_UI.onboarding.labelNama}
        </label>
        <input
          id="proyek-nama"
          type="text"
          placeholder={TEKS_UI.onboarding.placeholderNama}
          aria-describedby={errors.name ? 'proyek-nama-galat' : undefined}
          {...register('name')}
          className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
        />
        {errors.name ? (
          <p id="proyek-nama-galat" className="mt-1 text-xs text-[var(--danger)]">
            {errors.name.message}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="proyek-fokus" className="block text-sm font-medium text-[var(--text)]">
          {TEKS_UI.onboarding.labelFokus}
        </label>
        <textarea
          id="proyek-fokus"
          rows={3}
          placeholder={TEKS_UI.onboarding.placeholderFokus}
          aria-describedby={errors.focus_summary ? 'proyek-fokus-galat' : undefined}
          {...register('focus_summary')}
          className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]"
        />
        {errors.focus_summary ? (
          <p id="proyek-fokus-galat" className="mt-1 text-xs text-[var(--danger)]">
            {errors.focus_summary.message}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="proyek-kategori" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.onboarding.labelKategori}
          </label>
          <select
            id="proyek-kategori"
            {...register('category')}
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
          >
            {KATEGORI_PROYEK.map((kat) => (
              <option key={kat} value={kat}>
                {TEKS_UI.kategoriLabel[kat]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.onboarding.labelWarna}
          </span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {WARNA_PROYEK.map((kunci) => {
              const aktif = warnaDipilih === kunci;
              return (
                <button
                  key={kunci}
                  type="button"
                  onClick={() => setValue('color', kunci)}
                  aria-pressed={aktif}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                    aktif
                      ? 'border-[var(--border-strong)] bg-[var(--surface-active)] text-[var(--text)]'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <PenandaProyek warna={kunci} />
                  <span>{TEKS_UI.warnaLabel[kunci]}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="proyek-mulai" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.onboarding.labelMulai}
          </label>
          <input
            id="proyek-mulai"
            type="date"
            aria-describedby={errors.start_date ? 'proyek-mulai-galat' : undefined}
            {...register('start_date', {
              setValueAs: (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v),
            })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          />
          {errors.start_date ? (
            <p id="proyek-mulai-galat" className="mt-1 text-xs text-[var(--danger)]">
              {errors.start_date.message}
            </p>
          ) : null}
        </div>
        <div>
          <label htmlFor="proyek-selesai" className="block text-sm font-medium text-[var(--text)]">
            {TEKS_UI.onboarding.labelSelesai}
          </label>
          <input
            id="proyek-selesai"
            type="date"
            aria-describedby={errors.end_date ? 'proyek-selesai-galat' : undefined}
            {...register('end_date', {
              setValueAs: (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v),
            })}
            className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          />
          {errors.end_date ? (
            <p id="proyek-selesai-galat" className="mt-1 text-xs text-[var(--danger)]">
              {errors.end_date.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
        {aksiSekunder}
        <button
          type="submit"
          disabled={sedangMengirim}
          className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--action)] px-5 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-60"
        >
          {sedangMengirim ? TEKS_UI.onboarding.sedangMenyimpan : TEKS_UI.onboarding.tombolBuat}
        </button>
      </div>
    </form>
  );
}
