import type { HasilUraiSumber, SegmenTerurai } from '../pengurai/tipe-pengurai.js';

export interface MetadataBarisAdapter {
  pj?: string;
  dueRaw?: string;
  statusKind?: 'task' | 'decision' | 'note';
  judulBersih?: string;
}

export interface HasilAdaptasiSumber {
  parsed: HasilUraiSumber;
  konteksBagian: Map<number, 'decision' | 'task' | 'note' | null>;
  diabaikan: Set<number>;
  metadataBaris: Map<number, MetadataBarisAdapter>;
}

const RE_PREFIX_TIMESTAMP_SPEAKER =
  /^\s*[[(]\s*\d{1,2}:\d{2}(?::\d{2})?\s*[\])]\s+(.+)$/;

const RE_BARIS_TABEL = /^\s*\|(.+)\|\s*$/;
const RE_PEMISAH_TABEL = /^\s*\|[\s:|-]+\|\s*$/;
const RE_STATUS_SELESAI = /\b(?:selesai|done|closed|tuntas|batal|cancelled|canceled)\b/i;

const RE_HEADER_EMAIL =
  /^(?:from|sent|to|cc|bcc|subject|date|dari|kepada|tanggal|perihal|lampiran)\s*:/i;
const RE_PEMISAH_FORWARD =
  /^(?:---+\s*(?:original|forwarded)\s+message\s*---+|forwarded\s+message|on\s+.+wrote\s*:)/i;
const RE_TANDA_TANGAN_EMAIL =
  /^(?:hormat\s+kami|salam\s+hormat|terima\s+kasih|best\s+regards|regards|warm\s+regards|thanks|sincerely)[,.!]?\s*$/i;
const RE_PERMINTAAN_ARAHAN_LAMA =
  /^(?:mohon\s+arahan|harap\s+arahan|forward(?:ed)?\s+dari|teruskan\s+dari)\b/i;

const RE_HEADING_BAGIAN =
  /^(?:[A-Z]\.\s*|#+\s*)?(keputusan|action\s*items?|tindak\s*lanjut|catatan|info|pembahasan|ringkasan|agenda|metadata)\b[:\s-]*$/i;
const RE_BULLET_AWAL = /^\s*(?:[-*•]|\d+[.)])\s+(.+)$/;
const RE_ACTION_NAMA_TUGAS =
  /^((?:(?:pak|bu|ibu|bapak|mas|mba|mbak|kak|bang)\s+)?[A-Z][a-zA-Z]{1,18})\s*(?:-|:|–)\s*(.+)$/;
const RE_BELUM_FIX_NOTE =
  /\b(?:belum\s+fix|masih\s+nunggu|menunggu\s+penawaran|belum\s+diputuskan|\btbd\b|belum\s+pasti)\b/i;

const RE_NAMA_DISCORD =
  /^(?:(?:pak|bu|ibu|bapak|mas|mba|mbak|kak|bang)\s+)?[A-Z][a-zA-Z0-9._-]{1,18}(?:\s+[A-Z][a-zA-Z0-9._-]{1,18})?$/;

const RE_SAPAAN_AWAL_PJ = /^(?:pak|bu|ibu|bapak|mas|mba|mbak|kak|bang)\s+/i;

const KATA_BUKAN_NAMA_DISCORD = new Set([
  'ok',
  'oke',
  'siap',
  'ya',
  'iya',
  'gas',
  'mantap',
  'lanjut',
  'catatan',
  'info',
  'agenda',
  'keputusan',
  'pembahasan',
  'senin',
  'selasa',
  'rabu',
  'kamis',
  'jumat',
  'sabtu',
  'minggu',
  'besok',
  'lusa',
  'hari',
  'tanggal',
  'jam',
  'pukul',
  'pagi',
  'siang',
  'sore',
  'malam',
  'link',
  'note',
  'todo',
  'tbd',
]);

/**
 * Menyamakan variasi sapaan pada nama PJ (mis. "Pak Hendra" == "Hendra", "Mbak Ani" == "Ani").
 */
export function normalisasiSapaanPj(nama: string): string {
  return nama.trim().replace(RE_SAPAAN_AWAL_PJ, '').trim().toLowerCase();
}

function deteksiKolomTabel(kolomHeader: string[]): {
  idxTugas: number;
  idxPj: number;
  idxDue: number;
  idxStatus: number;
  idxCatatan: number;
} | null {
  let idxTugas = -1;
  let idxPj = -1;
  let idxDue = -1;
  let idxStatus = -1;
  let idxCatatan = -1;

  for (let i = 0; i < kolomHeader.length; i += 1) {
    const h = kolomHeader[i]!.toLowerCase().trim();
    if (idxTugas === -1 && /\b(?:topik|tugas|item|kegiatan|aksi|pekerjaan|task)\b/.test(h)) {
      idxTugas = i;
    } else if (idxPj === -1 && /\b(?:pic|pj|owner|penanggung\s*jawab|pelaksana|assignee)\b/.test(h)) {
      idxPj = i;
    } else if (idxDue === -1 && /\b(?:deadline|tenggat|batas|jadwal|due|target)\b/.test(h)) {
      idxDue = i;
    } else if (idxStatus === -1 && /\b(?:status|progres|progress|keadaan)\b/.test(h)) {
      idxStatus = i;
    } else if (idxCatatan === -1 && /\b(?:catatan|keterangan|notes?|detail)\b/.test(h)) {
      idxCatatan = i;
    }
  }

  if (idxTugas === -1) return null;
  if (idxPj === -1 && idxDue === -1 && idxStatus === -1) return null;
  return { idxTugas, idxPj, idxDue, idxStatus, idxCatatan };
}

function cobaAdaptasiDiscord(parsed: HasilUraiSumber): HasilUraiSumber | null {
  if (parsed.has_speakers || parsed.segments.length < 4) return null;
  const segs = parsed.segments;
  let pasanganCocok = 0;
  for (let i = 0; i < segs.length - 1; i += 1) {
    const a = segs[i]!.text.trim();
    const b = segs[i + 1]!.text.trim();
    if (
      RE_NAMA_DISCORD.test(a) &&
      !KATA_BUKAN_NAMA_DISCORD.has(a.toLowerCase()) &&
      !a.includes(':') &&
      !a.includes('|') &&
      b.length > 0 &&
      !RE_BARIS_TABEL.test(b) &&
      !RE_HEADING_BAGIAN.test(b) &&
      !RE_BULLET_AWAL.test(b)
    ) {
      pasanganCocok += 1;
      i += 1;
    }
  }
  if (pasanganCocok < 2 || pasanganCocok * 2 < segs.length * 0.45) return null;

  const baru: SegmenTerurai[] = [];
  const peserta = new Set<string>();
  let pembicaraAktif: string | null = null;

  for (const s of segs) {
    const t = s.text.trim();
    if (
      RE_NAMA_DISCORD.test(t) &&
      !KATA_BUKAN_NAMA_DISCORD.has(t.toLowerCase()) &&
      !t.includes(':') &&
      !t.includes('http')
    ) {
      pembicaraAktif = t;
      peserta.add(t);
      continue;
    }
    if (pembicaraAktif && t.length > 0) {
      baru.push({
        ...s,
        idx: baru.length + 1,
        speaker_label: pembicaraAktif,
        is_phone_label: false,
        text: t,
      });
    } else {
      baru.push({ ...s, idx: baru.length + 1 });
    }
  }

  if (baru.length === 0 || peserta.size < 2) return null;
  return {
    ...parsed,
    detected_format: 'plain_dialog',
    has_speakers: true,
    participants: Array.from(peserta),
    segments: baru,
  };
}

/**
 * Mengadaptasi format multi-sumber (Zoom timestamp, tabel Markdown, notulen berheading,
 * email formal/forward berantai, dan Discord multi-baris) sebelum proses `extract()`.
 */
export function adaptasiSumberMultiFormat(parsedAsli: HasilUraiSumber): HasilAdaptasiSumber {
  const konteksBagian = new Map<number, 'decision' | 'task' | 'note' | null>();
  const diabaikan = new Set<number>();
  const metadataBaris = new Map<number, MetadataBarisAdapter>();

  // 1. Bersihkan prefix [HH:MM:SS] / (HH:MM:SS) pada label pembicara Zoom
  let adaPrefixTimestamp = false;
  const pesertaBaru = new Set<string>();
  let segmenKerja = parsedAsli.segments.map((s) => {
    if (!s.speaker_label) return s;
    const m = RE_PREFIX_TIMESTAMP_SPEAKER.exec(s.speaker_label);
    if (!m) {
      pesertaBaru.add(s.speaker_label);
      return s;
    }
    adaPrefixTimestamp = true;
    const bersih = m[1]!.trim();
    pesertaBaru.add(bersih);
    return { ...s, speaker_label: bersih };
  });

  let parsed: HasilUraiSumber = adaPrefixTimestamp
    ? {
        ...parsedAsli,
        detected_format: 'transcript_timestamp',
        has_speakers: true,
        participants: Array.from(pesertaBaru),
        segments: segmenKerja,
      }
    : parsedAsli;

  // 2. Deteksi Discord multi-baris tanpa titik dua bila belum berpembicara
  const discord = cobaAdaptasiDiscord(parsed);
  if (discord) {
    parsed = discord;
    segmenKerja = discord.segments;
  }

  // 3. Tabel Markdown (| col | col | ...)
  let petaTabel: ReturnType<typeof deteksiKolomTabel> = null;
  let dalamBlokEmail = false;
  let setelahTandaTangan = false;
  let bagianAktif: 'decision' | 'task' | 'note' | null = null;
  let adaHeading = false;

  const adaHeaderEmail = segmenKerja.some((s) => RE_HEADER_EMAIL.test(s.text.trim()));
  const segmenHasil: SegmenTerurai[] = [];

  for (const s of segmenKerja) {
    const trimmed = s.text.trim();

    // Tabel Markdown
    if (RE_PEMISAH_TABEL.test(trimmed)) {
      diabaikan.add(s.idx);
      segmenHasil.push(s);
      continue;
    }
    const mTabel = RE_BARIS_TABEL.exec(trimmed);
    if (mTabel) {
      const sel = mTabel[1]!.split('|').map((c) => c.trim());
      if (!petaTabel) {
        const det = deteksiKolomTabel(sel);
        if (det) {
          petaTabel = det;
          diabaikan.add(s.idx);
          segmenHasil.push(s);
          continue;
        }
      } else {
        const statusTeks = petaTabel.idxStatus >= 0 ? (sel[petaTabel.idxStatus] ?? '') : '';
        if (RE_STATUS_SELESAI.test(statusTeks)) {
          diabaikan.add(s.idx);
          segmenHasil.push(s);
          continue;
        }
        const tugasTeks = sel[petaTabel.idxTugas] ?? '';
        const pjTeks = petaTabel.idxPj >= 0 ? (sel[petaTabel.idxPj] ?? '') : '';
        const dueTeks = petaTabel.idxDue >= 0 ? (sel[petaTabel.idxDue] ?? '') : '';
        const catTeks = petaTabel.idxCatatan >= 0 ? (sel[petaTabel.idxCatatan] ?? '') : '';
        if (!tugasTeks) {
          diabaikan.add(s.idx);
          segmenHasil.push(s);
          continue;
        }
        const dueBersih = dueTeks && !/^[-–—]|^(?:tbd|n\/a)$/i.test(dueTeks) ? dueTeks : undefined;
        const pjBersih = pjTeks && !/^[-–—]|^(?:tbd|n\/a)$/i.test(pjTeks) ? pjTeks : undefined;
        const kalimatBersih = [
          tugasTeks,
          catTeks ? `(${catTeks})` : '',
          dueBersih ? `paling lambat ${dueBersih}` : '',
        ]
          .filter(Boolean)
          .join(' ')
          .trim();
        metadataBaris.set(s.idx, {
          ...(pjBersih ? { pj: pjBersih } : {}),
          ...(dueBersih ? { dueRaw: dueBersih } : {}),
          statusKind: 'task',
          judulBersih: tugasTeks,
        });
        segmenHasil.push({ ...s, text: kalimatBersih });
        continue;
      }
    } else if (petaTabel && trimmed.length > 0 && !trimmed.startsWith('|')) {
      petaTabel = null;
    }

    // Email formal & forward berantai
    if (adaHeaderEmail) {
      if (RE_PEMISAH_FORWARD.test(trimmed)) {
        dalamBlokEmail = true;
        setelahTandaTangan = false;
        diabaikan.add(s.idx);
        segmenHasil.push(s);
        continue;
      }
      if (RE_HEADER_EMAIL.test(trimmed)) {
        dalamBlokEmail = true;
        setelahTandaTangan = false;
        diabaikan.add(s.idx);
        segmenHasil.push(s);
        continue;
      }
      if (RE_TANDA_TANGAN_EMAIL.test(trimmed)) {
        setelahTandaTangan = true;
        diabaikan.add(s.idx);
        segmenHasil.push(s);
        continue;
      }
      if (setelahTandaTangan) {
        if (trimmed.length <= 80 || /@|\+?\d[\d\s-]{6,}/.test(trimmed)) {
          diabaikan.add(s.idx);
          segmenHasil.push(s);
          continue;
        }
        setelahTandaTangan = false;
      }
      if (trimmed.startsWith('>')) {
        const tanpaKutipan = trimmed.replace(/^>+\s*/, '').trim();
        if (!tanpaKutipan || RE_HEADER_EMAIL.test(tanpaKutipan)) {
          diabaikan.add(s.idx);
          segmenHasil.push(s);
          continue;
        }
        segmenHasil.push({ ...s, text: tanpaKutipan });
        continue;
      }
      if (dalamBlokEmail && RE_PERMINTAAN_ARAHAN_LAMA.test(trimmed)) {
        diabaikan.add(s.idx);
        segmenHasil.push(s);
        continue;
      }
      if (trimmed.length > 0) {
        dalamBlokEmail = false;
      }
    }

    // Notulen manual berstruktur (heading + bullet)
    const mHeading = RE_HEADING_BAGIAN.exec(trimmed);
    if (mHeading && trimmed.length <= 50) {
      adaHeading = true;
      const jenis = mHeading[1]!.toLowerCase();
      if (jenis.startsWith('keputusan')) bagianAktif = 'decision';
      else if (jenis.startsWith('action') || jenis.startsWith('tindak')) bagianAktif = 'task';
      else if (jenis.startsWith('catatan') || jenis.startsWith('info')) bagianAktif = 'note';
      else bagianAktif = null;
      diabaikan.add(s.idx);
      segmenHasil.push(s);
      continue;
    }

    if (adaHeading) {
      konteksBagian.set(s.idx, bagianAktif);
      const mBullet = RE_BULLET_AWAL.exec(trimmed);
      if (mBullet) {
        const isiBullet = mBullet[1]!.trim();
        if (RE_BELUM_FIX_NOTE.test(isiBullet)) {
          metadataBaris.set(s.idx, { statusKind: 'note', judulBersih: isiBullet });
          segmenHasil.push({ ...s, text: isiBullet });
          continue;
        }
        if (bagianAktif === 'task') {
          const mNamaTugas = RE_ACTION_NAMA_TUGAS.exec(isiBullet);
          if (mNamaTugas) {
            const pj = mNamaTugas[1]!.trim();
            const tugas = mNamaTugas[2]!.trim();
            if (!/\btbd\b/i.test(pj) && !/\btbd\b/i.test(tugas)) {
              metadataBaris.set(s.idx, { pj, statusKind: 'task', judulBersih: tugas });
              segmenHasil.push({ ...s, text: tugas });
              continue;
            }
          }
          metadataBaris.set(s.idx, { statusKind: 'task', judulBersih: isiBullet });
          segmenHasil.push({ ...s, text: isiBullet });
          continue;
        }
        if (bagianAktif === 'decision') {
          metadataBaris.set(s.idx, { statusKind: 'decision', judulBersih: isiBullet });
          segmenHasil.push({ ...s, text: isiBullet });
          continue;
        }
        if (bagianAktif === 'note') {
          metadataBaris.set(s.idx, { statusKind: 'note', judulBersih: isiBullet });
          segmenHasil.push({ ...s, text: isiBullet });
          continue;
        }
      }
    }

    segmenHasil.push(s);
  }

  return {
    parsed: { ...parsed, segments: segmenHasil },
    konteksBagian,
    diabaikan,
    metadataBaris,
  };
}
