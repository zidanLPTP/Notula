import { useState, type FormEvent } from 'react';
import { PencilSimple, Trash, UserPlus, Users } from '@phosphor-icons/react';
import { useParams } from 'react-router-dom';
import { bersihkanNamaOrang, type OrangDto } from '@notula/shared';
import { KerangkaSidebar } from '../../components/KerangkaSidebar.js';
import {
  useDaftarOrang,
  useHapusOrang,
  useSuntingOrang,
  useTambahOrang,
} from '../../hooks/useOrang.js';
import { useDaftarProyek, useDetailProyek } from '../../hooks/useProyek.js';
import { GalatApi } from '../../lib/klien-api.js';
import { TEKS_UI } from '../../strings/id.js';

export function HalamanAnggotaProyek() {
  const { id: projectId = '' } = useParams();
  const { data: daftarProyek = [] } = useDaftarProyek();
  const { data: proyek } = useDetailProyek(projectId);
  const { data: daftarOrang = [], isLoading } = useDaftarOrang(projectId);

  const tambahOrang = useTambahOrang(projectId);
  const suntingOrang = useSuntingOrang(projectId);
  const hapusOrang = useHapusOrang(projectId);

  const [namaOrang, setNamaOrang] = useState('');
  const [aliasOrang, setAliasOrang] = useState('');
  const [pesanGalat, setPesanGalat] = useState('');

  const [suntingId, setSuntingId] = useState<string | null>(null);
  const [namaSunting, setNamaSunting] = useState('');
  const [aliasSunting, setAliasSunting] = useState('');

  const uraiAlias = (teks: string) =>
    teks
      .split(',')
      .map((s) => bersihkanNamaOrang(s))
      .filter(Boolean);

  const tanganiTambah = async (e: FormEvent) => {
    e.preventDefault();
    setPesanGalat('');
    const namaBersih = bersihkanNamaOrang(namaOrang);
    if (!namaBersih) return;

    try {
      await tambahOrang.mutateAsync({
        display_name: namaBersih,
        aliases: uraiAlias(aliasOrang),
      });
      setNamaOrang('');
      setAliasOrang('');
    } catch (err) {
      if (err instanceof GalatApi) {
        setPesanGalat(err.message);
      } else {
        setPesanGalat(TEKS_UI.anggotaProyek.galatDuplikat);
      }
    }
  };

  const mulaiSunting = (orang: OrangDto) => {
    setSuntingId(orang.id);
    setNamaSunting(orang.display_name);
    setAliasSunting(orang.aliases.join(', '));
    setPesanGalat('');
  };

  const tanganiSimpanSunting = async (e: FormEvent, personId: string) => {
    e.preventDefault();
    setPesanGalat('');
    const namaBersih = bersihkanNamaOrang(namaSunting);
    if (!namaBersih) return;

    try {
      await suntingOrang.mutateAsync({
        personId,
        masukan: {
          display_name: namaBersih,
          aliases: uraiAlias(aliasSunting),
        },
      });
      setSuntingId(null);
    } catch (err) {
      if (err instanceof GalatApi) {
        setPesanGalat(err.message);
      } else {
        setPesanGalat(TEKS_UI.anggotaProyek.galatDuplikat);
      }
    }
  };

  return (
    <KerangkaSidebar daftarProyek={daftarProyek} proyekAktif={proyek}>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="border-b border-[var(--border)] pb-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Users size={14} />
            <span>{proyek?.name ?? '...'}</span>
          </div>
          <h1 className="mt-1 text-2xl font-semibold text-[var(--text)]">
            {TEKS_UI.anggotaProyek.judul}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-muted)]">
            {TEKS_UI.anggotaProyek.subjudul}
          </p>
        </header>

        <form
          onSubmit={(e) => void tanganiTambah(e)}
          className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6"
        >
          <h2 className="text-base font-semibold text-[var(--text)]">
            {TEKS_UI.anggotaProyek.judulForm}
          </h2>

          {pesanGalat ? (
            <p
              role="alert"
              className="rounded-lg bg-[var(--danger-soft)] px-3 py-2 text-sm text-[var(--danger)]"
            >
              {pesanGalat}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="anggota-nama" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.anggotaProyek.labelNamaOrang}
              </label>
              <input
                id="anggota-nama"
                type="text"
                value={namaOrang}
                onChange={(e) => setNamaOrang(e.target.value)}
                placeholder={TEKS_UI.anggotaProyek.placeholderNamaOrang}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
                required
              />
            </div>

            <div>
              <label htmlFor="anggota-alias" className="block text-sm font-medium text-[var(--text)]">
                {TEKS_UI.anggotaProyek.labelAliasOrang}
              </label>
              <input
                id="anggota-alias"
                type="text"
                value={aliasOrang}
                onChange={(e) => setAliasOrang(e.target.value)}
                placeholder={TEKS_UI.anggotaProyek.placeholderAliasOrang}
                className="mt-1.5 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={tambahOrang.isPending}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[var(--text)] px-4 py-2 text-sm font-medium text-[var(--surface)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            <UserPlus size={16} />
            <span>{TEKS_UI.anggotaProyek.tombolTambahOrang}</span>
          </button>
        </form>

        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6">
          {isLoading ? (
            <p className="text-sm text-[var(--text-muted)]">{TEKS_UI.sedangMemuat}</p>
          ) : daftarOrang.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm font-medium text-[var(--text)]">
                {TEKS_UI.anggotaProyek.orangKosongJudul}
              </p>
              <p className="mx-auto mt-1 max-w-md text-xs text-[var(--text-muted)]">
                {TEKS_UI.anggotaProyek.orangKosongIsi}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {daftarOrang.map((orang) => (
                <li key={orang.id} className="py-3 first:pt-0 last:pb-0">
                  {suntingId === orang.id ? (
                    <form
                      onSubmit={(e) => void tanganiSimpanSunting(e, orang.id)}
                      className="flex flex-col gap-2 sm:flex-row sm:items-center"
                    >
                      <input
                        type="text"
                        aria-label={TEKS_UI.anggotaProyek.labelNamaOrang}
                        value={namaSunting}
                        onChange={(e) => setNamaSunting(e.target.value)}
                        className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)]"
                        required
                      />
                      <input
                        type="text"
                        aria-label={TEKS_UI.anggotaProyek.labelAliasOrang}
                        value={aliasSunting}
                        onChange={(e) => setAliasSunting(e.target.value)}
                        placeholder={TEKS_UI.anggotaProyek.placeholderAliasOrang}
                        className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-sm text-[var(--text)]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={suntingOrang.isPending}
                          className="rounded-lg bg-[var(--text)] px-3 py-1.5 text-xs font-medium text-[var(--surface)]"
                        >
                          {TEKS_UI.anggotaProyek.tombolSimpanOrang}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSuntingId(null)}
                          className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-hover)]"
                        >
                          {TEKS_UI.anggotaProyek.tombolBatalSunting}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--text)]">
                          {orang.display_name}
                        </p>
                        {orang.aliases.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {orang.aliases.map((alias) => (
                              <span
                                key={alias}
                                className="rounded-md bg-[var(--surface-muted)] px-2 py-0.5 text-xs text-[var(--text-muted)]"
                              >
                                {alias}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => mulaiSunting(orang)}
                          aria-label={`${TEKS_UI.anggotaProyek.tombolSuntingOrang} ${orang.display_name}`}
                          className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                        >
                          <PencilSimple size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void hapusOrang.mutateAsync(orang.id)}
                          aria-label={`${TEKS_UI.anggotaProyek.tombolHapusOrang} ${orang.display_name}`}
                          className="rounded-lg p-2 text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)]"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </KerangkaSidebar>
  );
}
