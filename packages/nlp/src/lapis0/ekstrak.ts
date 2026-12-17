import type { ItemKind } from '@notula/shared';
import { ATURAN_ID, type AturanBahasaId } from '../aturan/muat-aturan.js';
import { classify } from '../klasifier/inferensi.js';
import type { HasilUraiSumber } from '../pengurai/tipe-pengurai.js';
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

function gabungGelembungBeruntun(parsed: HasilUraiSumber): HasilUraiSumber['segments'] {
  const hasil: HasilUraiSumber['segments'] = [];
  for (const seg of parsed.segments) {
    const prev = hasil[hasil.length - 1];
    if (
      prev &&
      prev.speaker_label &&
      seg.speaker_label &&
      !prev.is_phone_label &&
      !seg.is_phone_label &&
      prev.speaker_label.trim().toLowerCase() === seg.speaker_label.trim().toLowerCase()
    ) {
      const tsPrev = prev.ts ? new Date(prev.ts).getTime() : NaN;
      const tsCurr = seg.ts ? new Date(seg.ts).getTime() : NaN;
      const dalam2Menit =
        Number.isNaN(tsPrev) || Number.isNaN(tsCurr)
          ? true
          : tsCurr >= tsPrev && tsCurr - tsPrev <= 120_000;
      const teksTrim = seg.text.trim();
      const awalLanjutan = /^(?:bagian|sama|dan|terus|tp|tapi|plus|juga)\b/i.test(teksTrim);
      const pendekTanpaTutup =
        teksTrim.split(/\s+/).length <= 4 &&
        !/[?!.]$/.test(prev.text.trim()) &&
        !/^(?:tolong|mohon|fix|deal|sepakat|catatan:|info:|fyi)/i.test(teksTrim);

      if (dalam2Menit && (awalLanjutan || pendekTanpaTutup)) {
        hasil[hasil.length - 1] = {
          ...prev,
          text: `${prev.text.trim()} ${teksTrim}`,
        };
        continue;
      }
    }
    hasil.push(seg);
  }
  return hasil;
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

  const segmenGabung = gabungGelembungBeruntun(parsed);
  for (let i = 0; i < segmenGabung.length; i += 1) {
    const seg = segmenGabung[i]!;
    const anchorSegmen = seg.ts ?? anchorDefault;
    const daftarKalimat = segmentasiKalimat(seg.text, aturan);

    for (const kal of daftarKalimat) {
      totalKandidat += 1;
      const hasilNorm = normalize(kal.text, aturan);
      const deteksi = deteksiJenisDanPenanda(kal.text, hasilNorm, aturan);
      const bukti = buatBukti(seg.idx, seg.offset_start, kal.start, kal.end, kal.text);

      const hasilTanggal = resolveDates(kal.text, {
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
          evidence: [bukti],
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

      items.push({
        kind: jenisTerpilih,
        title: judul,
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
        evidence: [bukti],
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
