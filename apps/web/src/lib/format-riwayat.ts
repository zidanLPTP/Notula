import type { EventItemDto } from '@notula/shared';
import { TEKS_UI } from '../strings/id.js';

const LABEL_STATUS_FALLBACK: Record<string, string> = {
  todo: TEKS_UI.papan.kolomTodo,
  doing: TEKS_UI.papan.kolomDoing,
  done: TEKS_UI.papan.kolomDone,
};

function ambilTeksString(nilai: unknown): string | null {
  return typeof nilai === 'string' && nilai.trim().length > 0 ? nilai.trim() : null;
}

/**
 * Memformat entri `item_events` menjadi satu kalimat Bahasa Indonesia yang ramah
 * tanpa menampilkan UUID mentah atau kode teknis.
 */
export function formatKalimatRiwayat(ev: EventItemDto): string {
  const aktor = ev.actor_label?.trim() || 'Pengguna';
  const payload = ev.payload ?? {};
  const t = TEKS_UI.sidePeek.riwayat;

  if (ev.type === 'created') {
    return `${aktor} ${payload.manual ? t.dibuatManual : t.dibuatOtomatis}`;
  }

  if (ev.type === 'status_changed') {
    const dari =
      ambilTeksString(payload.from_label) ??
      (ambilTeksString(payload.from_work)
        ? LABEL_STATUS_FALLBACK[String(payload.from_work)] ?? null
        : null);
    const ke =
      ambilTeksString(payload.to_label) ??
      (ambilTeksString(payload.to_work)
        ? LABEL_STATUS_FALLBACK[String(payload.to_work)] ?? null
        : null);

    if (dari && ke) {
      return `${aktor} ${t.ubahStatusLengkap.replace('{dari}', dari).replace('{ke}', ke)}`;
    }
    if (ke) {
      return `${aktor} ${t.ubahStatusKe.replace('{ke}', ke)}`;
    }
    return `${aktor} ${t.ubahStatusFallback}`;
  }

  if (ev.type === 'due_changed') {
    const tenggat = ambilTeksString(payload.due_display);
    if (tenggat) {
      return `${aktor} ${t.ubahTenggat.replace('{tenggat}', tenggat)}`;
    }
    return `${aktor} ${t.ubahTenggatFallback}`;
  }

  if (ev.type === 'merged') {
    const kodeGabung = ambilTeksString(payload.merged_display_code);
    if (kodeGabung) {
      return `${aktor} ${t.gabungDenganKode.replace('{kode}', kodeGabung)}`;
    }
    const kodeTarget = ambilTeksString(payload.target_display_code);
    if (kodeTarget) {
      return `${aktor} ${t.gabungKeKode.replace('{kode}', kodeTarget)}`;
    }
    return `${aktor} ${t.gabungFallback}`;
  }

  if (ev.type === 'unmerged') {
    return `${aktor} ${t.pisahFallback}`;
  }

  return `${aktor} ${t.suntingFallback}`;
}
