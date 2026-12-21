import type { HasilUraiSumber } from '../pengurai/tipe-pengurai.js';

export type ModeDokumen = 'chat_rapat' | 'monolog_webinar';

const RE_PENANDA_WEBINAR_LISAN =
  /\b(?:teman-?teman|temen-?temen|teman\s*[123]|temen\s*[123]|next\s+slide|boleh\s+di\s*next|suara\s+(?:aku|saya)|terdengar|moderator|webinar|sesi\s+(?:ini|pertama|kedua|ketiga|siang|pagi|malam)|selamat\s+(?:pagi|siang|sore|malam)|kolom\s+chat|live\s+chat|guys|ges|peserta|absen|presensi|q\s*&\s*a|tanya\s+jawab)\b/gi;

/**
 * Mendeteksi karakter sumber secara otomatis agar aturan pemrosesan beradaptasi
 * antara percakapan chat rapat (default V3) dan transkrip monolog/webinar lisan (ASR).
 */
export function deteksiModeDokumen(parsed: HasilUraiSumber): ModeDokumen {
  if (parsed.has_speakers) return 'chat_rapat';
  const segmen = parsed.segments;
  if (segmen.length < 2) return 'chat_rapat';

  let totalKata = 0;
  let totalKarakter = 0;
  let jumlahSegmenPanjang = 0;
  let totalPenandaLisan = 0;
  const penandaUnik = new Set<string>();

  for (const s of segmen) {
    const teks = s.text.trim();
    if (!teks) continue;
    const jumlahKata = teks.split(/\s+/).length;
    totalKata += jumlahKata;
    totalKarakter += teks.length;
    if (jumlahKata >= 40 || teks.length >= 250) {
      jumlahSegmenPanjang += 1;
    }
    for (const m of teks.matchAll(RE_PENANDA_WEBINAR_LISAN)) {
      totalPenandaLisan += 1;
      penandaUnik.add(m[0]!.toLowerCase().replace(/\s+/g, ' '));
    }
  }

  const rataKata = totalKata / segmen.length;
  const rataKarakter = totalKarakter / segmen.length;
  const rasioPenanda = totalPenandaLisan / segmen.length;

  const polaParagrafPanjang =
    (rataKata >= 35 || rataKarakter >= 220) && (jumlahSegmenPanjang >= 2 || rasioPenanda >= 0.35);
  const polaWebinarPadat =
    segmen.length >= 3 && rataKata >= 22 && rasioPenanda >= 0.8 && penandaUnik.size >= 2;

  return polaParagrafPanjang || polaWebinarPadat ? 'monolog_webinar' : 'chat_rapat';
}
