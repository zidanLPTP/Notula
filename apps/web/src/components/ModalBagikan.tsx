import { useState } from 'react';
import { Check, Copy, Link as LinkIcon, Trash } from '@phosphor-icons/react';
import type { SharePermission, ShareTargetType } from '@notula/shared';
import {
  useBuatShare,
  useCabutShare,
  useDaftarShare,
  useSuntingShare,
} from '../hooks/useBerbagi.js';
import { TEKS_UI } from '../strings/id.js';
import { ModalAksesibel } from './ModalAksesibel.js';

export function ModalBagikan({
  terbuka,
  onTutup,
  targetType,
  targetId,
  judulTarget,
}: {
  terbuka: boolean;
  onTutup: () => void;
  targetType: ShareTargetType;
  targetId: string;
  judulTarget: string;
}) {
  const { data: semuaShare = [] } = useDaftarShare();
  const buatShare = useBuatShare();
  const suntingShare = useSuntingShare();
  const cabutShare = useCabutShare();

  const [permission, setPermission] = useState<SharePermission>('view');
  const [includeRaw, setIncludeRaw] = useState(false);
  const [tokenBaru, setTokenBaru] = useState<string | null>(null);
  const [tersalin, setTersalin] = useState(false);

  const daftarTautanTarget = semuaShare.filter(
    (s) => s.target_type === targetType && s.target_id === targetId && !s.revoked_at,
  );

  const tanganiBuat = async () => {
    const hasil = await buatShare.mutateAsync({
      target_type: targetType,
      target_id: targetId,
      permission,
      include_raw_text: includeRaw,
    });
    setTokenBaru(hasil.token);
    setTersalin(false);
  };

  const urlBerbagi = tokenBaru ? `${window.location.origin}/s/${tokenBaru}` : '';

  const salinUrl = async () => {
    if (!urlBerbagi) return;
    try {
      await navigator.clipboard.writeText(urlBerbagi);
      setTersalin(true);
    } catch {
      setTersalin(false);
    }
  };

  return (
    <ModalAksesibel terbuka={terbuka} onTutup={onTutup} judul={TEKS_UI.berbagi.judulModal}>
      <div className="space-y-4 text-sm">
        <p className="text-xs text-[var(--text-muted)]">
          {TEKS_UI.berbagi.subjudulModal} ({judulTarget})
        </p>

        <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3.5">
          <label
            htmlFor="bagikan-izin-tautan"
            className="block text-xs font-medium text-[var(--text-muted)]"
          >
            Izin akses tautan baru
          </label>
          <select
            id="bagikan-izin-tautan"
            aria-label="Izin akses tautan"
            value={permission}
            onChange={(e) => setPermission(e.target.value as SharePermission)}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
          >
            <option value="view">{TEKS_UI.berbagi.modeLihat}</option>
            <option value="edit">{TEKS_UI.berbagi.modeEdit}</option>
          </select>

          <label className="flex items-center gap-2 pt-1 text-xs text-[var(--text)]">
            <input
              type="checkbox"
              checked={includeRaw}
              onChange={(e) => setIncludeRaw(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--border)]"
            />
            <span>{TEKS_UI.berbagi.opsiTeksMentah}</span>
          </label>

          <button
            type="button"
            disabled={buatShare.isPending}
            onClick={() => void tanganiBuat()}
            className="mt-2 inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--action)] px-4 text-sm font-medium text-[var(--action-contrast)] hover:bg-[var(--action-hover)]"
          >
            <LinkIcon size={15} />
            <span>{TEKS_UI.berbagi.buatTautan}</span>
          </button>
        </div>

        {tokenBaru ? (
          <div className="rounded-xl border border-[var(--success)] bg-[var(--success-soft)] p-3 text-xs">
            <p className="font-medium text-[var(--success)]">
              Simpan tautan ini sekarang (token tidak ditampilkan ulang setelah modal ditutup):
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={urlBerbagi}
                aria-label="URL tautan berbagi"
                className="font-mono-notula flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--text)]"
              />
              <button
                type="button"
                onClick={() => void salinUrl()}
                className="inline-flex min-h-[32px] items-center gap-1 rounded bg-[var(--action)] px-3 text-xs font-medium text-[var(--action-contrast)]"
              >
                {tersalin ? <Check size={14} /> : <Copy size={14} />}
                <span>{tersalin ? TEKS_UI.berbagi.tersalin : TEKS_UI.berbagi.salinTautan}</span>
              </button>
            </div>
          </div>
        ) : null}

        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <p className="text-xs font-semibold text-[var(--text-muted)]">
            {TEKS_UI.berbagi.daftarAktif} ({daftarTautanTarget.length})
          </p>
          {daftarTautanTarget.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">{TEKS_UI.berbagi.belumAdaTautan}</p>
          ) : (
            <div className="space-y-2">
              {daftarTautanTarget.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
                >
                  <div>
                    <select
                      aria-label="Ubah izin tautan aktif"
                      value={s.permission}
                      onChange={(e) =>
                        void suntingShare.mutateAsync({
                          id: s.id,
                          data: { permission: e.target.value as SharePermission },
                        })
                      }
                      className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text)]"
                    >
                      <option value="view">Hanya Lihat</option>
                      <option value="edit">Dapat Menyunting</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => void cabutShare.mutateAsync(s.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash size={13} />
                    <span>{TEKS_UI.berbagi.cabutTautan}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ModalAksesibel>
  );
}
