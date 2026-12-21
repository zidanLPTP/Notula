import type { ItemKind } from '@notula/shared';
import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { classify } from '../klasifier/inferensi.js';
import type { HasilUraiSumber, SegmenTerurai } from '../pengurai/tipe-pengurai.js';
import { buildTitle } from './judul.js';
import { normalize, type HasilNormalisasi } from './normalisasi.js';
import { ekstrakDaftarPembicaraPercakapan, resolveAssignee } from './penanggung-jawab.js';
import { cekPertanyaanTerjawab } from './pertanyaan-terjawab.js';
import { segmentasiKalimat } from './segmentasi.js';
import { resolveDates } from './tanggal.js';
import type {
  BuktiEkstraksi,
  ExtractResult,
  ItemEkstraksi,
  KonteksEkstraksi,
  UsulanStatusEkstraksi,
} from './tipe-ekstraksi.js';

function cariPenandaCocok(
  teksNorm: string,
  kataSet: Set<string>,
  daftarPenanda: string[],
): string[] {
  const cocok: string[] = [];
  for (const p of daftarPenanda) {
    const bersih = p.trim().toLowerCase();
    if (!bersih) continue;
    if (bersih.endsWith(':')) {
      if (teksNorm.includes(bersih)) cocok.push(bersih);
      continue;
    }
    if (!bersih.includes(' ') && !bersih.includes('-')) {
      if (kataSet.has(bersih)) cocok.push(bersih);
      continue;
    }
    const idx = teksNorm.indexOf(bersih);
    if (idx >= 0) {
      const sebelum = idx === 0 ? ' ' : teksNorm[idx - 1]!;
      const sesudah = idx + bersih.length >= teksNorm.length ? ' ' : teksNorm[idx + bersih.length]!;
      if (!/[a-z0-9]/.test(sebelum) && !/[a-z0-9]/.test(sesudah)) {
        cocok.push(bersih);
      }
    }
  }
  return cocok;
}

function potongKutipanAman(teks: string): string {
  const rapi = teks.replace(/\s+/g, ' ').trim();
  return rapi.length <= 200 ? rapi : `${rapi.slice(0, 197).trim()}...`;
}

const RE_SALAM_PENUTUP_GABUNG =
  /\b(?:selamat\s+(?:pagi|siang|sore|malam)|terima\s+kasih|makasih|sama-?sama|sampai\s+jumpa|dadah|bye)\b/i;

const RE_ARTEFAK_WA_GABUNG =
  /(?:<media\s+tidak\s+disertakan>|media\s+omitted|pesan\s+ini\s+telah\s+dihapus|this\s+message\s+was\s+deleted)/i;

const RE_PEMBUKA_LANJUTAN =
  /^(?:jangan\s+lupa|oh\s+iya|btw|lanjut|terus|sekalian|besok|lusa|nanti|malam\s+ini|siang\s+ini|sore\s+ini)\b/i;

interface GrupSegmenGabung {
  segmenUtama: SegmenTerurai;
  indeksUtama: number;
  teksGabung: string;
  daftarSegmen: Array<{ seg: SegmenTerurai; start: number; end: number }>;
}

function selisihWaktuMs(a: SegmenTerurai, b: SegmenTerurai): number | null {
  if (!a.ts || !b.ts) return null;
  const ta = Date.parse(a.ts);
  const tb = Date.parse(b.ts);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return null;
  return Math.abs(tb - ta);
}

function bisaGabungBubble(sebelum: SegmenTerurai, sesudah: SegmenTerurai): boolean {
  if (!sebelum.speaker_label || !sesudah.speaker_label) return false;
  if (sebelum.speaker_label.trim().toLowerCase() !== sesudah.speaker_label.trim().toLowerCase()) {
    return false;
  }
  const dt = selisihWaktuMs(sebelum, sesudah);
  if (dt === null || dt > 120_000) return false;

  const tA = sebelum.text.trim();
  const tB = sesudah.text.trim();
  if (!tA || !tB) return false;
  if (RE_ARTEFAK_WA_GABUNG.test(tA) || RE_ARTEFAK_WA_GABUNG.test(tB)) return false;
  if (RE_SALAM_PENUTUP_GABUNG.test(tA) || RE_SALAM_PENUTUP_GABUNG.test(tB)) return false;
  if (tB.includes('?')) return false;
  if (/^(?:catatan|info|nb|fyi|penting)\s*:/i.test(tB)) return false;

  const sudahTutupTandaBaca = /[.!?]$/.test(tA);
  if (sudahTutupTandaBaca) return false;

  const jumlahKataA = tA.split(/\s+/).length;
  return jumlahKataA <= 10 || RE_PEMBUKA_LANJUTAN.test(tA);
}

function bangunGrupBubble(parsed: HasilUraiSumber): GrupSegmenGabung[] {
  const hasil: GrupSegmenGabung[] = [];
  let i = 0;
  while (i < parsed.segments.length) {
    const awal = parsed.segments[i]!;
    const grup: GrupSegmenGabung = {
      segmenUtama: awal,
      indeksUtama: i,
      teksGabung: awal.text,
      daftarSegmen: [{ seg: awal, start: 0, end: awal.text.length }],
    };

    let j = i;
    while (j + 1 < parsed.segments.length && j - i < 2) {
      const prev = parsed.segments[j]!;
      const next = parsed.segments[j + 1]!;
      if (!parsed.has_speakers || !bisaGabungBubble(prev, next)) break;
      const offsetBaru = grup.teksGabung.length + 1;
      grup.teksGabung = `${grup.teksGabung} ${next.text}`;
      grup.daftarSegmen.push({
        seg: next,
        start: offsetBaru,
        end: offsetBaru + next.text.length,
      });
      j += 1;
    }

    hasil.push(grup);
    i = j + 1;
  }
  return hasil;
}

const RE_CANDAAN_HIPOTETIS =
  /\b(?:giveaway|ngimpi|mimpi\s+dulu)\b|\bkalau\b[^.!?]{0,50}\b(?:menang|dapat|traktir)\b/i;

const RE_SAPAAN_PEMBUKA_RAPAT =
  /^(?:(?:halo|hai|pagi|siang|sore|malam)\s+(?:guys|ges|semua|semuanya|teman-teman|temen-temen|tim)[,.!\s]*)+(?:sudah|udah|dah)\s+pada\s+(?:kumpul|hadir|online|masuk)\b/i;

const RE_SAPAAN_WAKTU_MURNI =
  /^(?:selamat\s+(?:pagi|siang|sore|malam)|(?:pagi|siang|sore|malam)\s+(?:guys|ges|semua|semuanya|teman-teman|temen-temen|tim))\b/i;

const RE_LARANGAN_IMBAUAN_UMUM =
  /\b(?:jangan\s+pernah|selalu\s+(?:simpan|backup|cadangkan|pastikan)|ingat\s+ya\s*,?\s*(?:apapun|jangan|selalu|semua))\b/i;

const RE_ALASAN_BERHALANGAN_PRIBADI =
  /\b(?:sorry|maaf)\b[^.!?]{0,30}\b(?:aku|saya|gw|gue)\s+(?:ga\s*bisa|gak\s*bisa|tidak\s+bisa|berhalangan)\b/i;

function apakahHanyaObjekKontak(teksKalimat: string): boolean {
  return (
    /\b(?:ini\s+)?kontak\s+(?:mitra|vendor|admin|dosen|pembimbing|lapangan|pic)\b/i.test(
      teksKalimat,
    ) && !/\b(?:tolong|minta|mohon|kirim|buat|cek|hubungi\s+untuk\s+konfirmasi)\b/i.test(teksKalimat)
  );
}

function buatDaftarBuktiGrup(
  grup: GrupSegmenGabung,
  startKalimat: number,
  endKalimat: number,
  teksKalimat: string,
): BuktiEkstraksi[] {
  if (grup.daftarSegmen.length === 1) {
    return [
      buatBukti(
        grup.segmenUtama.idx,
        grup.segmenUtama.offset_start,
        startKalimat,
        endKalimat,
        teksKalimat,
      ),
    ];
  }
  const hasil: BuktiEkstraksi[] = [];
  for (const bagian of grup.daftarSegmen) {
    if (bagian.end <= startKalimat || bagian.start >= endKalimat) continue;
    const lokalStart = Math.max(0, startKalimat - bagian.start);
    const lokalEnd = Math.min(bagian.seg.text.length, endKalimat - bagian.start);
    hasil.push(
      buatBukti(
        bagian.seg.idx,
        bagian.seg.offset_start,
        lokalStart,
        lokalEnd,
        bagian.seg.text.slice(lokalStart, lokalEnd),
      ),
    );
  }
  return hasil.length > 0
    ? hasil
    : [
        buatBukti(
          grup.segmenUtama.idx,
          grup.segmenUtama.offset_start,
          0,
          grup.segmenUtama.text.length,
          teksKalimat,
        ),
      ];
}

function bangunDeskripsiOtomatis(params: {
  teksKalimat: string;
  judul: string;
  teksGrup: string;
  jumlahSegmenGabung: number;
}): string | undefined {
  const sumber = (
    params.jumlahSegmenGabung > 1 ? params.teksGrup : params.teksKalimat
  )
    .replace(/\s+/g, ' ')
    .trim();
  const judulNorm = params.judul.toLowerCase().replace(/[.!?]+$/g, '').trim();
  const sumberNorm = sumber.toLowerCase().replace(/[.!?]+$/g, '').trim();
  if (!sumber || sumberNorm === judulNorm) return undefined;
  if (sumber.length <= params.judul.length + 12) return undefined;
  return sumber.length <= 240 ? sumber : `${sumber.slice(0, 237).trim()}...`;
}

function buatBukti(
  segmentIdx: number,
  offsetSegmen: number,
  startKalimat: number,
  endKalimat: number,
  teksKalimat: string,
): BuktiEkstraksi {
  return {
    segmentIdx,
    start: offsetSegmen + startKalimat,
    end: offsetSegmen + endKalimat,
    quote: potongKutipanAman(teksKalimat),
  };
}

function deteksiJenisDanPenanda(
  teksAsliKalimat: string,
  hasilNorm: HasilNormalisasi,
  aturan: AturanBahasaId,
): {
  kind: ItemKind | null;
  statusProposal: 'done' | 'postpone' | 'drop' | null;
  triggers: string[];
  skorDasar: number;
  isCandaanKondisional: boolean;
} {
  const teksNorm = hasilNorm.ternormalisasi;
  const kataSet = new Set(teksNorm.match(/[a-z0-9_]+/g) ?? []);
  const triggers: string[] = [];

  const candaanCocok = cariPenandaCocok(
    teksNorm,
    kataSet,
    aturan.penanda.candaan_kondisional ?? [],
  );
  const isCandaanKondisional = candaanCocok.length > 0;

  const catatanCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.catatan_eksplisit);
  if (catatanCocok.length > 0) {
    triggers.push(...catatanCocok.map((t) => `catatan:${t}`));
    return { kind: 'note', statusProposal: null, triggers, skorDasar: 0.84, isCandaanKondisional };
  }

  // Guard V3a: larangan atau imbauan umum kolektif diklasifikasikan sebagai note (tanpa PJ pribadi)
  if (RE_LARANGAN_IMBAUAN_UMUM.test(teksNorm)) {
    triggers.push('catatan:imbauan_umum');
    return { kind: 'note', statusProposal: null, triggers, skorDasar: 0.84, isCandaanKondisional };
  }

  const batalCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.batal);
  if (batalCocok.length > 0) {
    triggers.push(...batalCocok.map((t) => `batal:${t}`));
  }

  const diundurCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.diundur);
  if (diundurCocok.length > 0) {
    triggers.push(...diundurCocok.map((t) => `diundur:${t}`));
  }

  const selesaiCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.selesai);
  if (selesaiCocok.length > 0) {
    triggers.push(...selesaiCocok.map((t) => `selesai:${t}`));
  }

  const relawanCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.relawan);
  const direktifCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.direktif);
  const kerjaCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.kata_kerja_perintah);
  const komitmenCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.komitmen);
  const kewajibanCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.kewajiban);
  const keputusanCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.keputusan);
  const tanyaCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.pertanyaan);
  const tenggatCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.tenggat);
  const domainCocok = cariPenandaCocok(teksNorm, kataSet, aturan.istilah_domain);

  let statusProposal: 'done' | 'postpone' | 'drop' | null = null;
  if (batalCocok.length > 0) statusProposal = 'drop';
  else if (diundurCocok.length > 0) statusProposal = 'postpone';
  else if (selesaiCocok.length > 0 && direktifCocok.length === 0) statusProposal = 'done';

  // Prioritaskan relawan ("siapa yang bisa...") sebagai task tanpa PJ
  if (relawanCocok.length > 0) {
    triggers.push(...relawanCocok.map((t) => `relawan:${t}`));
    return { kind: 'task', statusProposal, triggers, skorDasar: 0.76, isCandaanKondisional };
  }

  // Keputusan ("disepakati", "kita pakai", "fix", "deal", "sepakat", "ralat", "diundur jadi")
  if (keputusanCocok.length > 0) {
    triggers.push(...keputusanCocok.map((t) => `keputusan:${t}`));
    if (domainCocok.length > 0) triggers.push(...domainCocok.map((d) => `domain:${d}`));
    return { kind: 'decision', statusProposal, triggers, skorDasar: 0.84, isCandaanKondisional };
  }

  // Pertanyaan eksplisit ('?' atau kata tanya tanpa perintah direktif kuat)
  // Tekan keluhan retoris/ekspresif tanpa konteks pertanyaan informasi/keputusan.
  const adaTandaTanya = teksAsliKalimat.includes('?');
  const adalahRetoris =
    /\b(?:siapa\s+sih\s+(?:yang|yg)\s+(?:tidak|ga|gk|gak)|masa\s+sih|apaan\s+sih|kok\s+gitu)\b/i.test(
      teksNorm,
    ) ||
    (/\?\?+/.test(teksAsliKalimat) && domainCocok.length === 0 && tanyaCocok.length === 0);

  if (
    !adalahRetoris &&
    (adaTandaTanya || tanyaCocok.length > 0) &&
    direktifCocok.length === 0 &&
    komitmenCocok.length === 0
  ) {
    if (adaTandaTanya) triggers.push('tanda:?');
    triggers.push(...tanyaCocok.map((t) => `tanya:${t}`));
    return {
      kind: 'question',
      statusProposal,
      triggers,
      skorDasar: adaTandaTanya ? 0.82 : 0.72,
      isCandaanKondisional,
    };
  }

  // Tekan kandidat tugas bila kalimat menyatakan kejadian sudah selesai/lampau, dibatalkan, atau penolakan/ketidakmampuan tanpa direktif baru.
  const penolakanCocok = cariPenandaCocok(teksNorm, kataSet, aturan.penanda.penolakan ?? []);
  const sudahLampauAtauBatal =
    ((selesaiCocok.length > 0 ||
      batalCocok.length > 0 ||
      penolakanCocok.length > 0 ||
      /\bsudah\s+(?:aku|saya|kita)\s+(?:kirim|kirimkan|kerjakan|kerjain|unggah|upload|selesaikan|bereskan)\b/.test(
        teksNorm,
      )) &&
      direktifCocok.length === 0);

  // Tugas (direktif / komitmen / kewajiban / kata kerja perintah + penguat tenggat)
  const skorTugas =
    (direktifCocok.length > 0 ? 0.35 : 0) +
    (kerjaCocok.length > 0 ? 0.28 : 0) +
    (komitmenCocok.length > 0 ? 0.35 : 0) +
    (kewajibanCocok.length > 0 ? 0.25 : 0) +
    (tenggatCocok.length > 0 ? 0.15 : 0) +
    (domainCocok.length > 0 ? 0.08 : 0);

  if (
    !sudahLampauAtauBatal &&
    (direktifCocok.length > 0 ||
      komitmenCocok.length > 0 ||
      kewajibanCocok.length > 0 ||
      (kerjaCocok.length > 0 && (tenggatCocok.length > 0 || !statusProposal)))
  ) {
    triggers.push(...direktifCocok.map((t) => `direktif:${t}`));
    triggers.push(...kerjaCocok.map((t) => `aksi:${t}`));
    triggers.push(...komitmenCocok.map((t) => `komitmen:${t}`));
    triggers.push(...kewajibanCocok.map((t) => `wajib:${t}`));
    triggers.push(...tenggatCocok.map((t) => `tenggat:${t}`));
    triggers.push(...domainCocok.map((t) => `domain:${t}`));

    const skorDasar = Math.min(0.92, Number((0.46 + skorTugas).toFixed(2)));
    if (skorTugas >= 0.28) {
      return { kind: 'task', statusProposal, triggers, skorDasar, isCandaanKondisional };
    }
  }

  return { kind: null, statusProposal, triggers, skorDasar: 0, isCandaanKondisional };
}

/**
 * Mesin ekstraksi Lapis 0 (aturan deterministik Bahasa Indonesia) atas hasil `parseSource()`.
 * Tidak pernah membaca jam sistem secara langsung maupun mengakses jaringan/basis data.
 */
export function extract(parsed: HasilUraiSumber, konteks: KonteksEkstraksi): ExtractResult {
  const mulai = performance.now();
  const aturan = konteks.aturan ?? ATURAN_ID;
  const tz = konteks.tz ?? 'Asia/Jakarta';
  const anchorDefault =
    konteks.occurredAt ?? konteks.anchorFallbackIso ?? '2026-12-14T09:00:00+07:00';

  const items: ItemEkstraksi[] = [];
  const statusProposals: UsulanStatusEkstraksi[] = [];
  const pembicaraPercakapan = ekstrakDaftarPembicaraPercakapan(parsed);
  let totalKandidat = 0;

  const mode = konteks.mode ?? (konteks.model ? 'hybrid' : 'rules_only');
  const modelAktif = mode === 'hybrid' ? (konteks.model ?? null) : null;

  const daftarGrup = bangunGrupBubble(parsed);
  for (const grup of daftarGrup) {
    const seg = grup.segmenUtama;
    const i = grup.indeksUtama;
    const anchorSegmen = seg.ts ?? anchorDefault;
    const daftarKalimat = segmentasiKalimat(grup.teksGabung, aturan);

    for (const kal of daftarKalimat) {
      totalKandidat += 1;
      const hasilNorm = normalize(kal.text, aturan);

      // Guard V3a: saring sapaan pembuka rapat, gurauan hipotetis, dan alasan berhalangan pribadi
      if (
        RE_SAPAAN_PEMBUKA_RAPAT.test(kal.text.trim()) ||
        RE_CANDAAN_HIPOTETIS.test(hasilNorm.ternormalisasi) ||
        RE_ALASAN_BERHALANGAN_PRIBADI.test(hasilNorm.ternormalisasi) ||
        apakahHanyaObjekKontak(hasilNorm.ternormalisasi)
      ) {
        continue;
      }

      const deteksi = deteksiJenisDanPenanda(kal.text, hasilNorm, aturan);
      const buktiList = buatDaftarBuktiGrup(grup, kal.start, kal.end, kal.text);
      const bukti = buktiList[0]!;

      // Guard V3a: jangan parsing kata waktu dari sapaan murni ("Malam guys", "Selamat pagi")
      const adalahSapaanWaktu = RE_SAPAAN_WAKTU_MURNI.test(kal.text.trim());
      const hasilTanggal = adalahSapaanWaktu
        ? null
        : resolveDates(kal.text, {
            anchorIso: anchorSegmen,
            tz,
            projectStartDate: konteks.projectContext?.startDate ?? null,
            projectEndDate: konteks.projectContext?.endDate ?? null,
            aturan,
          });

      if (deteksi.statusProposal) {
        statusProposals.push({
          type: deteksi.statusProposal,
          targetHint: buildTitle({
            kalimatAsli: kal.text,
            kind: 'task',
            dueRaw: hasilTanggal?.raw,
            aturan,
          }),
          ...(deteksi.statusProposal === 'postpone' && hasilTanggal?.iso
            ? { newDue: hasilTanggal.iso }
            : {}),
          evidence: buktiList,
        });
      }

      let jenisTerpilih: ItemKind | null = deteksi.kind;
      let skorPenanda = deteksi.skorDasar;
      let tierItem: ItemEkstraksi['tier'] = 'rules';
      const triggersFinal = [...deteksi.triggers];

      const hasilKlas =
        modelAktif && deteksi.kind !== 'note' ? classify(modelAktif, kal.text, aturan) : null;

      // Mode hybrid (Konfigurasi B): klasifier 5 kelas dapat menangkap komitmen implisit atau menyaring kalimat 'other'.
      if (modelAktif && hasilKlas && deteksi.kind !== 'note') {
        if (
          jenisTerpilih === null &&
          !deteksi.statusProposal &&
          (hasilKlas.label === 'task' ||
            hasilKlas.label === 'decision' ||
            hasilKlas.label === 'question') &&
          hasilKlas.probabilities[hasilKlas.label] >= 0.48
        ) {
          jenisTerpilih = hasilKlas.label;
          skorPenanda = 0.25;
          tierItem = 'classifier';
          triggersFinal.push(`klasifier:${hasilKlas.label}`);
        }
      }

      const itemSebelumnya = items[items.length - 1];
      const adalahLanjutanTenggatPendek =
        hasilTanggal &&
        itemSebelumnya &&
        itemSebelumnya.kind === 'task' &&
        !itemSebelumnya.due &&
        kal.text.trim().split(/\s+/).length <= 8 &&
        /^(?:tp|tapi)\b/i.test(kal.text.trim());

      if (!jenisTerpilih || adalahLanjutanTenggatPendek) {
        if (
          hasilTanggal &&
          itemSebelumnya &&
          itemSebelumnya.kind === 'task' &&
          !itemSebelumnya.due &&
          kal.text.trim().split(/\s+/).length <= 10
        ) {
          itemSebelumnya.due = {
            iso: hasilTanggal.iso ?? '',
            approx: hasilTanggal.approx,
            raw: hasilTanggal.raw,
            resolved: hasilTanggal.resolved,
          };
          itemSebelumnya.evidence.push(bukti);
        }
        continue;
      }

      const judul = buildTitle({
        kalimatAsli: kal.text,
        kind: jenisTerpilih,
        dueRaw: hasilTanggal?.raw,
        aturan,
      });

      const pj =
        jenisTerpilih === 'task'
          ? resolveAssignee({
              hasilNorm,
              segmenSaatIni: seg,
              indeksSegmen: i,
              parsed,
              konteks,
              pembicaraPercakapan,
            })
          : { needsCheck: false };

      const possiblyAnswered =
        jenisTerpilih === 'question'
          ? cekPertanyaanTerjawab({
              teksPertanyaanNorm: hasilNorm.ternormalisasi,
              segmenAsal: seg,
              indeksSegmen: i,
              parsed,
              anchorFallbackIso: anchorDefault,
              tz,
              aturan,
            })
          : undefined;

      let keyakinan = skorPenanda;
      if (modelAktif && hasilKlas && jenisTerpilih !== 'note') {
        const pKlas = hasilKlas.probabilities[jenisTerpilih];
        const bonus = (hasilTanggal?.resolved ? 0.45 : 0) + (pj.assignee ? 0.55 : 0);
        const penaltiRetoris =
          jenisTerpilih === 'question' &&
          !triggersFinal.includes('tanda:?') &&
          hasilKlas.label === 'other'
            ? modelAktif.weights.penaltiRetoris
            : 0;
        const skorGabungan =
          modelAktif.weights.w1 * pKlas +
          modelAktif.weights.w2 * skorPenanda +
          modelAktif.weights.w3 * bonus -
          penaltiRetoris;

        // Saring salah positif kalimat non-aksi (other) bila skor gabungan jatuh di bawah ambang ragu.
        const penaltiOther =
          hasilKlas.label === 'other' && hasilKlas.probabilities.other >= 0.65 && skorPenanda < 0.85
            ? 0.28
            : 0;

        keyakinan = skorGabungan - penaltiOther;
        if (keyakinan < modelAktif.thresholds.ragu) {
          continue;
        }
        if (tierItem === 'rules' && pKlas >= 0.55) {
          tierItem = 'classifier';
        }
      } else {
        if (jenisTerpilih === 'task') {
          if (pj.assignee && !pj.needsCheck) keyakinan += 0.06;
          if (hasilTanggal?.resolved) keyakinan += 0.04;
        }
      }

      if (!parsed.has_speakers) {
        // Ambang lebih konservatif saat transkrip tidak memisahkan pembicara
        keyakinan = Math.max(0.45, keyakinan - 0.12);
      }
      if (hasilTanggal && hasilTanggal.needsCheck) {
        keyakinan = Math.min(keyakinan, hasilTanggal.confidence);
      }
      if (deteksi.isCandaanKondisional) {
        keyakinan = Math.min(keyakinan, 0.55);
      }

      const keyakinanFinal = Number(Math.min(0.98, Math.max(0.35, keyakinan)).toFixed(2));
      const ambangYakin = modelAktif ? modelAktif.thresholds.yakin : 0.75;
      const needsCheck =
        deteksi.isCandaanKondisional ||
        Boolean(pj.needsCheck) ||
        Boolean(hasilTanggal?.needsCheck) ||
        keyakinanFinal < ambangYakin ||
        (!parsed.has_speakers && jenisTerpilih === 'task' && !pj.assignee);

      const deskripsiOtomatis = bangunDeskripsiOtomatis({
        teksKalimat: kal.text,
        judul,
        teksGrup: grup.teksGabung,
        jumlahSegmenGabung: grup.daftarSegmen.length,
      });

      items.push({
        kind: jenisTerpilih,
        title: judul,
        ...(deskripsiOtomatis ? { description: deskripsiOtomatis } : {}),
        ...(pj.assignee ? { assignee: pj.assignee } : {}),
        ...(pj.reasonNote ? { assigneeNote: pj.reasonNote } : {}),
        ...(hasilTanggal
          ? {
              due: {
                iso: hasilTanggal.iso ?? '',
                approx: hasilTanggal.approx,
                raw: hasilTanggal.raw,
                resolved: hasilTanggal.resolved,
              },
            }
          : {}),
        confidence: keyakinanFinal,
        needsCheck,
        ...(possiblyAnswered !== undefined ? { possiblyAnswered } : {}),
        tier: tierItem,
        evidence: buktiList,
        triggers: Array.from(new Set(triggersFinal)),
      });
    }
  }

  return {
    items,
    statusProposals,
    stats: {
      segments: parsed.segments.length,
      candidates: totalKandidat,
      llmCalls: 0,
      ms: Number((performance.now() - mulai).toFixed(2)),
    },
  };
}
