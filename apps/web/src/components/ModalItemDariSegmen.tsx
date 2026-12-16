import { useEffect, useState, type FormEvent, type RefObject } from 'react';
import { JENIS_ITEM, type ItemKind, type OrangDto } from '@notula/shared';
import { useBuatItemManual } from '../hooks/useItem.js';
import { TEKS_UI } from '../strings/id.js';
import { ModalAksesibel } from './ModalAksesibel.js';

export interface KandidatKutipanSegmen {
  sourceId: string;
  segmentId: string;
  segmentIdx: number;
  quote: string;
}

export interface PosisiPopoverSeleksi extends KandidatKutipanSegmen {
  top: number;
  left: number;
}

function cariElemenSegmen(node: Node | null): HTMLElement | null {
  let curr: Node | null = node;
  while (curr) {
    if (curr instanceof HTMLElement && curr.dataset.segmentId) {
      return curr;
    }
    curr = curr.parentNode;
  }
  return null;
}

export function useSeleksiSatuSegmen(opsi: {
  aktif: boolean;
  containerRef: RefObject<HTMLElement | null>;
}) {
  const [seleksi, setSeleksi] = useState<PosisiPopoverSeleksi | null>(null);

  useEffect(() => {
    if (!opsi.aktif) {
      setSeleksi(null);
      return;
    }

    const tanganiSeleksi = () => {
      // Jangan tampilkan popover di layar sentuh agar tidak menutupi menu Copy/Paste OS.
      if (
        typeof window === 'undefined' ||
        window.matchMedia?.('(pointer: coarse)').matches
      ) {
        setSeleksi(null);
        return;
      }

      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSeleksi(null);
        return;
      }

      const elAwal = cariElemenSegmen(sel.anchorNode);
      const elAkhir = cariElemenSegmen(sel.focusNode);
      if (!elAwal || !elAkhir || elAwal !== elAkhir) {
        // Seleksi melintas dua segmen berbeda diabaikan rapi.
        setSeleksi(null);
        return;
      }

      const wadah = opsi.containerRef.current;
      if (wadah && !wadah.contains(elAwal)) {
        setSeleksi(null);
        return;
      }

      const teks = sel.toString().replace(/\s+/g, ' ').trim();
      if (teks.length < 3) {
        setSeleksi(null);
        return;
      }

      const rect = sel.getRangeAt(0).getBoundingClientRect();
      const sourceId = elAwal.dataset.sourceId ?? '';
      const segmentId = elAwal.dataset.segmentId ?? '';
      const segmentIdx = Number(elAwal.dataset.segmentIdx ?? '1');
      if (!sourceId || !segmentId) {
        setSeleksi(null);
        return;
      }

      setSeleksi({
        sourceId,
        segmentId,
        segmentIdx,
        quote: teks.slice(0, 200),
        top: Math.max(12, rect.top - 44),
        left: Math.max(12, Math.min(window.innerWidth - 220, rect.left)),
      });
    };

    document.addEventListener('mouseup', tanganiSeleksi);
    document.addEventListener('keyup', tanganiSeleksi);
    return () => {
      document.removeEventListener('mouseup', tanganiSeleksi);
      document.removeEventListener('keyup', tanganiSeleksi);
    };
  }, [opsi.aktif, opsi.containerRef]);

  return { seleksi, bersihkanSeleksi: () => setSeleksi(null) };
}

export function ModalItemDariSegmen({
  kandidat,
  projectId,
  daftarOrang,
  onTutup,
  onSukses,
}: {
  kandidat: KandidatKutipanSegmen | null;
  projectId: string;
  daftarOrang: OrangDto[];
  onTutup: () => void;
  onSukses?: (pesan: string) => void;
}) {
  const buatManual = useBuatItemManual();
  const [jenis, setJenis] = useState<ItemKind>('task');
  const [judul, setJudul] = useState('');
  const [pjId, setPjId] = useState('');
  const [tenggat, setTenggat] = useState('');
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (!kandidat) return;
    setJenis('task');
    setJudul(kandidat.quote.slice(0, 80));
    setPjId('');
    setTenggat('');
    setGalat(null);
  }, [kandidat]);

  const kirim = async (e: FormEvent) => {
    e.preventDefault();
    if (!kandidat) return;
    if (judul.trim().length < 2) {
      setGalat('Judul item minimal 2 karakter.');
      return;
    }

    try {
      await buatManual.mutateAsync({
        project_id: projectId,
        kind: jenis,
        title: judul.trim(),
        review_state: 'confirmed',
        assignee_person_id: pjId || null,
        due_at: tenggat ? `${tenggat}T17:00:00.000Z` : null,
        source_id: kandidat.sourceId,
        segment_id: kandidat.segmentId,
        quote: kandidat.quote.slice(0, 200),
      });
      onSukses?.(TEKS_UI.koreksi.toastDiterima);
      onTutup();
    } catch (err) {
      setGalat(err instanceof Error ? err.message : 'Gagal menyimpan item.');
    }
  };

  return (
    <ModalAksesibel
      terbuka={Boolean(kandidat)}
      onTutup={onTutup}
      judul={TEKS_UI.koreksi.jadikanItemModalJudul}
    >
      {kandidat ? (
        <form onSubmit={(e) => void kirim(e)} className="space-y-4">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
            <div className="font-mono-notula text-[11px] text-[var(--text-muted)]">
              {TEKS_UI.koreksi.kutipanTerpilih} #{String(kandidat.segmentIdx).padStart(3, '0')}
            </div>
            <p className="mt-1 leading-relaxed text-[var(--text)]">&ldquo;{kandidat.quote}&rdquo;</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="seg-item-jenis" className="block text-xs font-medium text-[var(--text)]">
                Jenis
              </label>
              <select
                id="seg-item-jenis"
                value={jenis}
                onChange={(e) => setJenis(e.target.value as ItemKind)}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              >
                {JENIS_ITEM.map((j) => (
                  <option key={j} value={j}>
                    {TEKS_UI.papan.jenisItem[j]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="seg-item-pj" className="block text-xs font-medium text-[var(--text)]">
                Penanggung jawab
              </label>
              <select
                id="seg-item-pj"
                value={pjId}
                onChange={(e) => setPjId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
              >
                <option value="">{TEKS_UI.koreksi.tanpaPj}</option>
                {daftarOrang.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="seg-item-judul" className="block text-xs font-medium text-[var(--text)]">
              Judul item
            </label>
            <input
              id="seg-item-judul"
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          <div>
            <label htmlFor="seg-item-tenggat" className="block text-xs font-medium text-[var(--text)]">
              Tenggat (opsional)
            </label>
            <input
              id="seg-item-tenggat"
              type="date"
              value={tenggat}
              onChange={(e) => setTenggat(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            />
          </div>

          {galat ? (
            <p role="alert" className="text-xs text-[var(--danger)]">
              {galat}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onTutup}
              className="min-h-[38px] rounded-lg border border-[var(--border)] px-3.5 text-sm hover:bg-[var(--surface-hover)]"
            >
              {TEKS_UI.koreksi.batalSunting}
            </button>
            <button
              type="submit"
              disabled={buatManual.isPending}
              className="min-h-[38px] rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)] disabled:opacity-50"
            >
              {TEKS_UI.koreksi.simpanManual}
            </button>
          </div>
        </form>
      ) : null}
    </ModalAksesibel>
  );
}
