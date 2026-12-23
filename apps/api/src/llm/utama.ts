import crypto from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { hapusSlashAkhir } from '../infra/url.js';
import {
  ATURAN_ID,
  deduplikasiItemLintasSegmen,
  resolveDates,
  validasiTanggalWajar,
  type ItemEkstraksi,
  type KonteksProyekNlp,
  type OrangKonteks,
  type SegmenTerurai,
} from '@notula/nlp';
import {
  bersihkanNamaOrang,
  skemaKeluaranLlmUtama,
  type KeluaranLlmUtama,
} from '@notula/shared';
import type { BasisDataNotula } from '../db/client.js';
import { aiSettings, llmProviders } from '../db/schema.js';
import { dekripsiKunciApi } from '../infra/enkripsi-kunci.js';
import { validasiBaseUrlLlm } from '../infra/validasi-ssrf.js';
import type { FetchLlmFn } from './adapter.js';
import { BudgetLlmRepository, MAKS_PANGGILAN_PER_SUMBER } from './budget.js';
import { buatKunciCacheLlm, CacheLlmRepository } from './cache.js';
import { siapkanTeksAmanLlm } from './redact.js';

export type AlasanFallbackLlm =
  | 'budget_exhausted'
  | 'rate_limit'
  | 'timeout'
  | 'auth_error'
  | 'invalid_response'
  | 'unconfigured'
  | 'chunk_limit';

export interface OpsiEnvLlmServer {
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

export type ItemEkstraksiDenganDeskripsi = ItemEkstraksi & {
  description?: string;
};

export interface HasilLlmUtama {
  berhasil: boolean;
  items: ItemEkstraksiDenganDeskripsi[];
  llmCalls: number;
  llmMs: number;
  alasanFallback?: AlasanFallbackLlm;
}

const MAKS_SEGMEN_PER_CHUNK = 120;
const MAKS_KARAKTER_PER_CHUNK = 24_000;
const OVERLAP_SEGMEN_CHUNK = 5;
const TIMEOUT_LLM_UTAMA_MS = 90_000;
const BATAS_GAGAL_NONAKTIF = 3;
const COOLDOWN_RATE_LIMIT_MS = 60 * 60 * 1000;
const COOLDOWN_QUOTA_MS = 6 * 60 * 60 * 1000;
const COOLDOWN_TIMEOUT_MS = 15 * 60 * 1000;

const STOPLIST_PJ_SET = new Set([
  ...ATURAN_ID.bukan_nama,
  ...ATURAN_ID.stopwords,
  ...ATURAN_ID.penanda.kata_kelompok_tanpa_pj,
  ...ATURAN_ID.penanda.kata_ganti_ambigu,
]);

const RE_MASA_LALU_TUGAS =
  /\b(?:kemarin|tadi\s+(?:pagi|siang|sore|malam|malem)|semalam|(?:minggu|pekan|bulan)\s+lalu)\b/i;

class GalatPanggilanLlm extends Error {
  constructor(
    readonly alasan: AlasanFallbackLlm,
    readonly bolehRetry: boolean,
    pesan: string,
  ) {
    super(pesan);
  }
}

export function pecahChunkSegmen(segmenList: SegmenTerurai[]): SegmenTerurai[][] {
  if (segmenList.length === 0) return [];
  const chunks: SegmenTerurai[][] = [];
  let awal = 0;

  while (awal < segmenList.length) {
    let akhir = awal;
    let totalKar = 0;

    while (akhir < segmenList.length && akhir - awal < MAKS_SEGMEN_PER_CHUNK) {
      const teksSeg = segmenList[akhir]!.text;
      if (akhir > awal && totalKar + teksSeg.length > MAKS_KARAKTER_PER_CHUNK) {
        break;
      }
      totalKar += teksSeg.length;
      akhir += 1;
    }

    chunks.push(segmenList.slice(awal, akhir));
    if (akhir >= segmenList.length) break;

    const langkahBerikut = Math.max(1, akhir - OVERLAP_SEGMEN_CHUNK);
    awal = langkahBerikut <= awal ? akhir : langkahBerikut;
  }

  return chunks;
}

function formatWaktuAcuan(anchorIso: string, tz: string): string {
  const dt = new Date(anchorIso);
  if (Number.isNaN(dt.getTime())) return anchorIso;
  try {
    const hari = new Intl.DateTimeFormat('id-ID', {
      timeZone: tz,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
    return `${hari} (${tz}, ISO: ${anchorIso})`;
  } catch {
    return anchorIso;
  }
}

function hashDaftarOrang(people: OrangKonteks[]): string {
  const ringkas = people
    .map((p) => `${p.id}:${p.displayName}:${(p.aliases ?? []).join(',')}`)
    .sort((a, b) => {
      if (a < b) return -1;
      if (a > b) return 1;
      return 0;
    })
    .join('|');
  return crypto.createHash('sha256').update(ringkas, 'utf8').digest('hex').slice(0, 12);
}

async function panggilChunkLlmUtama(
  params: {
    baseUrl: string;
    model: string;
    apiKey: string | null;
    allowLocalLlmUrl: boolean;
    teksChunk: string;
    anchorIso: string;
    tz: string;
    daftarAnggota: string[];
    konteksProyek: string;
    konteksDokumen?: string;
  },
  fetchFn: FetchLlmFn,
): Promise<{ keluaran: KeluaranLlmUtama; tokensIn: number; tokensOut: number }> {
  let urlValid: URL;
  try {
    urlValid = await validasiBaseUrlLlm(params.baseUrl, params.allowLocalLlmUrl);
  } catch {
    throw new GalatPanggilanLlm('unconfigured', false, 'URL layanan tidak valid.');
  }

  const endpoint = `${hapusSlashAkhir(urlValid.toString())}/chat/completions`;
  const sistem = [
    'Kamu asisten ekstraksi catatan kerja dan notulen Bahasa Indonesia yang sangat teliti.',
    `Waktu acuan pesan: ${formatWaktuAcuan(params.anchorIso, params.tz)}.`,
    'Ekstrak HANYA item aktif yang masih perlu ditindaklanjuti atau diingat dari segmen [seg #N].',
    'ATURAN PENYARINGAN KETAT:',
    '1) ABAIKAN basa-basi, candaan, sapaan, dan SEMUA kabar/tugas yang SUDAH SELESAI atau lampau (mis. "sudah selesai", "udh aku kirim", "udah di-push", "merged", "udah dibayar", "sudah diarsipkan", "done", "beres"). Jangan masukkan ke task, decision, maupun note.',
    '2) Jika sebuah keputusan, nominal, angka, atau tenggat diralat pada segmen lebih akhir, keluarkan HANYA versi akhirnya.',
    '3) Jika sebuah pertanyaan sudah terjawab atau diputuskan di dalam obrolan yang sama, JANGAN keluarkan lagi sebagai question.',
    '4) Gabungkan poin yang maknanya duplikat menjadi 1 item terkuat (jangan buat 2 item serupa).',
    '5) Klasifikasi tepat: task = aksi mendatang yang jelas; decision = kesepakatan final; question = pertanyaan yang benar-benar belum terjawab; note = aturan/batasan penting yang masih berlaku (bukan laporan progres lampau).',
    '6) JANGAN membuat task dari artikel berita atau tindakan pihak ketiga (mis. pemerintah, dinas, instansi umum).',
    '7) JANGAN jadikan penerima laporan ("kabari saya", "laporkan ke X"), pengirim email, atau alamat Cc sebagai assignee_name.',
    '8) Perhatikan waktu sore/malam/EOD: "sore jam 4" = 16:00, "pukul 20.00" = 20:00, "EOD" = 17:00. Untuk rentang pendaftaran "A sampai B", catat tanggal tutup B. Jangan ubah "minggu kedua Januari" menjadi tanggal bulan sebelumnya.',
    'ATURAN KUALITAS JUDUL & DESKRIPSI:',
    '- title: ringkas, tegas, jelas (3-12 kata, <=80 karakter). Untuk task, awali kata kerja aksi (Kirim, Buat, Perbaiki, Urus, Cek, Rapikan, Siapkan). Jangan tulis ulang nama PJ di awal judul bila sudah diisi di assignee_name. Hindari kata ganti samar seperti "ini/itu/tadi".',
    '- description: maksimal 1-2 kalimat singkat (<=240 karakter) berisi detail, syarat, format, lokasi, atau konteks penting yang tidak muat di judul. Isi null bila judul sudah cukup jelas.',
    '- assignee_name: ambil dari daftar anggota proyek jika jelas siapa penanggung jawabnya; null bila belum jelas.',
    '- due_text: tulis frasa tenggat apa adanya jika ada; null bila tidak ada.',
    '- Jangan mengarang item atau ID segmen yang tidak ada.',
    'Jawab HANYA JSON valid berbentuk:',
    '{"items":[{"kind":"task|decision|question|note","title":"ringkas <=80 kar","description":"detail singkat <=240 kar atau null","assignee_name":string|null,"due_text":string|null,"confidence":0.0-1.0,"evidenceSegmentIds":[number],"evidenceQuote":"kutipan singkat <=180 kar"}]}',
    ...(params.konteksDokumen
      ? [
          'RUJUKAN DOKUMEN PENDUKUNG PROYEK (gunakan bila relevan untuk memperkaya bukti 4 jenis item, jangan mengarang fakta di luar dokumen):',
          '- task: rujuk spesifikasi/TOR/tenggat resmi bila tercantum.',
          '- decision: cek kesesuaian aturan/anggaran/target dokumen.',
          '- question: catat bila jawaban sebenarnya sudah tersedia di dokumen beserta halaman.',
          '- note: perkaya konteks tabel/gambar/chart bila relevan.',
        ]
      : []),
  ].join('\n');

  const pengguna = JSON.stringify({
    konteks_proyek: params.konteksProyek,
    anggota_proyek: params.daftarAnggota,
    ...(params.konteksDokumen ? { dokumen_pendukung: params.konteksDokumen } : {}),
    segmen: params.teksChunk,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_LLM_UTAMA_MS);

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (params.apiKey) {
      headers.Authorization = `Bearer ${params.apiKey}`;
    }

    let res: Response;
    try {
      res = await fetchFn(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: params.model,
          temperature: 0,
          messages: [
            { role: 'system', content: sistem },
            { role: 'user', content: pengguna },
          ],
        }),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new GalatPanggilanLlm('timeout', false, 'Permintaan melebihi batas waktu.');
      }
      throw new GalatPanggilanLlm('invalid_response', true, 'Kegagalan jaringan sementara.');
    }

    if (res.status === 429) {
      throw new GalatPanggilanLlm('rate_limit', false, 'Batas laju layanan tercapai.');
    }
    if (res.status === 402) {
      throw new GalatPanggilanLlm('budget_exhausted', false, 'Kuota model habis atau berbayar.');
    }
    if (res.status === 401 || res.status === 403) {
      throw new GalatPanggilanLlm('auth_error', false, 'Autentikasi layanan ditolak.');
    }
    if (res.status >= 500) {
      throw new GalatPanggilanLlm('invalid_response', true, `Layanan mengembalikan HTTP ${res.status}.`);
    }
    if (!res.ok) {
      throw new GalatPanggilanLlm('invalid_response', false, `HTTP ${res.status}`);
    }

    try {
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const teksKeluaran = data.choices?.[0]?.message?.content ?? '';
      const jsonBersih = teksKeluaran
        .replace(/^```json\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = skemaKeluaranLlmUtama.parse(JSON.parse(jsonBersih));
      return {
        keluaran: parsed,
        tokensIn: data.usage?.prompt_tokens ?? Math.ceil((sistem.length + pengguna.length) / 4),
        tokensOut: data.usage?.completion_tokens ?? Math.ceil(jsonBersih.length / 4),
      };
    } catch {
      throw new GalatPanggilanLlm('invalid_response', false, 'Keluaran JSON tidak sesuai skema.');
    }
  } finally {
    clearTimeout(timeout);
  }
}

async function panggilDenganSatuRetry(
  params: Parameters<typeof panggilChunkLlmUtama>[0],
  fetchFn: FetchLlmFn,
) {
  try {
    return await panggilChunkLlmUtama(params, fetchFn);
  } catch (err) {
    if (err instanceof GalatPanggilanLlm && err.bolehRetry) {
      return panggilChunkLlmUtama(params, fetchFn);
    }
    throw err;
  }
}

function cocokkanPjProyek(
  kandidat: string | null | undefined,
  people: OrangKonteks[],
): { personId?: string; name: string; needsCheck: boolean } | null {
  if (!kandidat) return null;
  const bersih = bersihkanNamaOrang(kandidat);
  if (bersih.length < 2) return null;
  const lower = bersih.toLowerCase();
  if (STOPLIST_PJ_SET.has(lower)) return null;

  for (const org of people) {
    const semuaSebutan = [org.displayName, ...(org.aliases ?? [])];
    if (semuaSebutan.some((s) => bersihkanNamaOrang(s).toLowerCase() === lower)) {
      return { personId: org.id, name: org.displayName, needsCheck: false };
    }
  }

  return { name: bersih, needsCheck: true };
}

function tokenSetJudul(judul: string): Set<string> {
  return new Set(
    judul
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2),
  );
}

function kemiripanJudul(a: string, b: string): number {
  const sa = tokenSetJudul(a);
  const sb = tokenSetJudul(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let irisan = 0;
  for (const t of sa) if (sb.has(t)) irisan += 1;
  const gabungan = sa.size + sb.size - irisan;
  return gabungan > 0 ? irisan / gabungan : 0;
}

function deduplikasiOverlap(items: ItemEkstraksi[]): ItemEkstraksi[] {
  const hasil: ItemEkstraksi[] = [];
  for (const item of items) {
    const segSetBaru = new Set(item.evidence.map((e) => e.segmentIdx));
    const idxDuplikat = hasil.findIndex((sudah) => {
      if (sudah.kind !== item.kind) return false;
      const adaIrisanSegmen = sudah.evidence.some((e) => segSetBaru.has(e.segmentIdx));
      if (!adaIrisanSegmen) return false;
      return kemiripanJudul(sudah.title, item.title) >= 0.55;
    });

    if (idxDuplikat >= 0) {
      const lama = hasil[idxDuplikat]!;
      const terkuat = item.confidence > lama.confidence ? item : lama;
      const buktiGabung = [...lama.evidence];
      for (const b of item.evidence) {
        if (!buktiGabung.some((x) => x.segmentIdx === b.segmentIdx)) {
          buktiGabung.push(b);
        }
      }
      hasil[idxDuplikat] = {
        ...terkuat,
        evidence: buktiGabung,
      };
      continue;
    }

    hasil.push(item);
  }
  return hasil;
}

interface KandidatPenyedia {
  id: string | null;
  baseUrl: string;
  model: string;
  apiKey: string | null;
  consecutiveFailures: number;
}

async function catatSuksesPenyedia(db: BasisDataNotula, id: string | null) {
  if (!id) return;
  const sekarang = new Date().toISOString();
  await db
    .update(llmProviders)
    .set({
      status: 'active',
      consecutive_failures: 0,
      cooldown_until: null,
      last_error_code: null,
      last_error_message: null,
      last_checked_at: sekarang,
      updated_at: sekarang,
    })
    .where(eq(llmProviders.id, id));
}

async function catatGagalPenyedia(
  db: BasisDataNotula,
  kandidat: KandidatPenyedia,
  alasan: AlasanFallbackLlm,
) {
  if (!kandidat.id) return;
  const gagalBaru = kandidat.consecutiveFailures + 1;
  const sekarangMs = Date.now();
  const sekarang = new Date(sekarangMs).toISOString();

  let statusBaru: 'active' | 'cooldown' | 'disabled' = 'active';
  let cooldownUntil: string | null = null;
  let pesan = 'Model belum dapat merespons dengan benar.';

  if (alasan === 'auth_error') {
    statusBaru = 'disabled';
    pesan = 'Kunci akses ditolak. Dinonaktifkan otomatis sampai diperbarui.';
  } else if (alasan === 'rate_limit') {
    statusBaru = 'cooldown';
    cooldownUntil = new Date(sekarangMs + COOLDOWN_RATE_LIMIT_MS).toISOString();
    pesan = 'Batas pemakaian sementara tercapai. Diistirahatkan 1 jam.';
  } else if (alasan === 'budget_exhausted') {
    statusBaru = 'cooldown';
    cooldownUntil = new Date(sekarangMs + COOLDOWN_QUOTA_MS).toISOString();
    pesan = 'Kuota harian habis atau model berbayar. Diistirahatkan 6 jam.';
  } else if (alasan === 'timeout') {
    if (gagalBaru >= BATAS_GAGAL_NONAKTIF) {
      statusBaru = 'cooldown';
      cooldownUntil = new Date(sekarangMs + COOLDOWN_TIMEOUT_MS).toISOString();
      pesan = 'Terlalu sering melewati batas waktu. Diistirahatkan 15 menit.';
    } else {
      pesan = 'Waktu tunggu habis saat memproses catatan.';
    }
  } else if (alasan === 'invalid_response') {
    if (gagalBaru >= BATAS_GAGAL_NONAKTIF) {
      statusBaru = 'disabled';
      pesan = 'Format respons tidak kompatibel 3 kali berturut-turut. Dinonaktifkan otomatis.';
    } else {
      pesan = 'Format respons tidak kompatibel.';
    }
  }

  await db
    .update(llmProviders)
    .set({
      status: statusBaru,
      consecutive_failures: gagalBaru,
      cooldown_until: cooldownUntil,
      last_error_code: alasan,
      last_error_message: pesan,
      last_checked_at: sekarang,
      updated_at: sekarang,
    })
    .where(and(eq(llmProviders.id, kandidat.id)));
}

async function muatKandidatPenyedia(
  params: {
    db: BasisDataNotula;
    workspaceId: string;
    encryptionKey: string;
    setting: typeof aiSettings.$inferSelect;
    envLlm?: OpsiEnvLlmServer;
  },
): Promise<KandidatPenyedia[]> {
  const rows = await params.db
    .select()
    .from(llmProviders)
    .where(eq(llmProviders.workspace_id, params.workspaceId))
    .orderBy(asc(llmProviders.slot));

  const kandidat: KandidatPenyedia[] = [];
  const sekarangMs = Date.now();

  if (rows.length > 0) {
    for (const row of rows) {
      if (!row.is_enabled) continue;
      if (row.status === 'disabled') continue;
      if (
        row.status === 'cooldown' &&
        row.cooldown_until &&
        new Date(row.cooldown_until).getTime() > sekarangMs
      ) {
        continue;
      }

      let apiKey: string | null = null;
      if (row.api_key_enc) {
        try {
          apiKey = dekripsiKunciApi(row.api_key_enc, params.encryptionKey);
        } catch {
          await catatGagalPenyedia(
            params.db,
            {
              id: row.id,
              baseUrl: row.base_url,
              model: row.model,
              apiKey: null,
              consecutiveFailures: row.consecutive_failures,
            },
            'auth_error',
          );
          continue;
        }
      }

      if (row.base_url.trim() && row.model.trim()) {
        kandidat.push({
          id: row.id,
          baseUrl: row.base_url.trim(),
          model: row.model.trim(),
          apiKey,
          consecutiveFailures: row.consecutive_failures,
        });
      }
    }
    return kandidat;
  }

  // Fallback kompatibilitas mundur untuk workspace lama / pengujian yang memakai ai_settings atau env.
  const baseUrl = params.setting.base_url?.trim() || params.envLlm?.baseUrl?.trim() || '';
  const model = params.setting.model?.trim() || params.envLlm?.model?.trim() || '';
  let apiKey: string | null = null;
  if (params.setting.api_key_enc) {
    try {
      apiKey = dekripsiKunciApi(params.setting.api_key_enc, params.encryptionKey);
    } catch {
      return [];
    }
  } else if (params.envLlm?.apiKey?.trim()) {
    apiKey = params.envLlm.apiKey.trim();
  }

  if (baseUrl && model) {
    kandidat.push({
      id: null,
      baseUrl,
      model,
      apiKey,
      consecutiveFailures: 0,
    });
  }
  return kandidat;
}

function bangunItemsDariKeluaran(
  keluaran: KeluaranLlmUtama,
  petaSegmen: Map<number, SegmenTerurai>,
  people: OrangKonteks[],
  anchorIso: string,
  tz: string,
  projectContext?: KonteksProyekNlp,
): ItemEkstraksiDenganDeskripsi[] {
  const hasil: ItemEkstraksiDenganDeskripsi[] = [];
  for (const rawItem of keluaran.items) {
    const segIdsValid = rawItem.evidenceSegmentIds.filter((id) => petaSegmen.has(id));
    if (segIdsValid.length === 0) continue;

    const bukti = segIdsValid.map((segIdx) => {
      const seg = petaSegmen.get(segIdx)!;
      const teksSegKecil = seg.text.toLowerCase();
      const quoteBersih = rawItem.evidenceQuote.trim().slice(0, 200);
      const kutipanCocok =
        quoteBersih.length >= 4 &&
        teksSegKecil.includes(quoteBersih.slice(0, Math.min(20, quoteBersih.length)).toLowerCase());
      return {
        segmentIdx: segIdx,
        start: seg.offset_start,
        end: seg.offset_start + seg.text.length,
        quote: kutipanCocok ? quoteBersih : seg.text.slice(0, 200),
        kutipanCocok,
      };
    });

    const semuaKutipanCocok = bukti.some((b) => b.kutipanCocok);
    const pj = rawItem.kind === 'task' ? cocokkanPjProyek(rawItem.assignee_name, people) : null;

    let dueObj: ItemEkstraksi['due'] | undefined;
    let dueNeedsCheck = false;
    if (rawItem.due_text && rawItem.due_text.trim().length > 0) {
      const tidakLampau = !RE_MASA_LALU_TUGAS.test(rawItem.due_text);
      const hasilTgl = tidakLampau
        ? resolveDates(rawItem.due_text, {
            anchorIso,
            tz,
            projectStartDate: projectContext?.startDate ?? null,
            projectEndDate: projectContext?.endDate ?? null,
          })
        : null;
      if (hasilTgl && hasilTgl.resolved && hasilTgl.iso) {
        dueObj = {
          iso: hasilTgl.iso,
          approx: hasilTgl.approx,
          raw: rawItem.due_text.trim(),
          resolved: true,
        };
        dueNeedsCheck = hasilTgl.needsCheck;
      } else if (tidakLampau) {
        dueObj = {
          iso: '',
          approx: true,
          raw: rawItem.due_text.trim(),
          resolved: false,
        };
        dueNeedsCheck = true;
      }
    }

    const conf = Number(Math.min(0.98, Math.max(0.35, rawItem.confidence)).toFixed(2));
    const needsCheck =
      !semuaKutipanCocok || Boolean(pj?.needsCheck) || dueNeedsCheck || conf < 0.75;

    const deskripsiBersih = rawItem.description?.trim().slice(0, 300) || '';
    hasil.push({
      kind: rawItem.kind,
      title: rawItem.title.slice(0, 80),
      ...(deskripsiBersih ? { description: deskripsiBersih } : {}),
      ...(pj
        ? {
            assignee: {
              ...(pj.personId ? { personId: pj.personId } : {}),
              name: pj.name,
              reason: pj.personId ? 'name' : 'candidate_name',
            },
          }
        : {}),
      ...(dueObj ? { due: dueObj } : {}),
      confidence: conf,
      needsCheck,
      tier: 'classifier',
      evidence: bukti.map(({ segmentIdx, start, end, quote }) => ({
        segmentIdx,
        start,
        end,
        quote,
      })),
      triggers: ['llm_first'],
    });
  }
  return hasil;
}

const RE_MINGGU_KE_BULAN_LLM =
  /\b(?:minggu|pekan)\s+(?:ke-?[1-5]|pertama|kedua|ketiga|keempat)\s+(?:januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|january|february|march|may|june|july|august|october|december)\b/i;

const RE_WAKTU_SORE_MALAM_LLM =
  /\b(?:(sore|malam|malem)\s+(?:jam|pukul)\s+(\d{1,2})(?:[.:](\d{2}))?|(?:jam|pukul)\s+(\d{1,2})(?:[.:](\d{2}))?\s*(sore|malam|malem))\b/i;

const RE_RENTANG_A_SAMPAI_B_LLM =
  /\b(\d{1,2})\s*(?:-|s\.?d\.?|sampai(?:\s+dengan)?|hingga)\s*(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|jan|feb|mar|apr|jun|jul|agu|agt|sep|sept|okt|nov|des)/i;

function offsetMenitZona(tz: string): number {
  if (tz === 'Asia/Makassar' || tz === 'Asia/Ujung_Pandang') return 8 * 60;
  if (tz === 'Asia/Jayapura') return 9 * 60;
  if (tz === 'UTC' || tz === 'Etc/UTC') return 0;
  return 7 * 60;
}

function setJamLokalPadaIso(isoUtc: string, jamLokal: number, menitLokal: number, tz: string): string {
  const dt = new Date(isoUtc);
  if (Number.isNaN(dt.getTime())) return isoUtc;
  const off = offsetMenitZona(tz);
  const lokal = new Date(dt.getTime() + off * 60_000);
  const utcBaru = Date.UTC(
    lokal.getUTCFullYear(),
    lokal.getUTCMonth(),
    lokal.getUTCDate(),
    jamLokal,
    menitLokal,
    0,
  ) - off * 60_000;
  return new Date(utcBaru).toISOString();
}

/**
 * Pasca-proses deterministik pada keluaran LLM:
 * - memvalidasi kewajaran tahun via `validasiTanggalWajar`,
 * - memperbaiki jam sore/malam/EOD dan menjaga frasa "minggu kedua <bulan>",
 * - menandai rentang tanggal "A sampai B" untuk dicek,
 * - menggabungkan duplikat lintas chunk via `deduplikasiItemLintasSegmen`.
 */
export function rapikanPascaProsesLlm(
  items: ItemEkstraksiDenganDeskripsi[],
  anchorIso: string,
  tz: string = 'Asia/Jakarta',
): ItemEkstraksiDenganDeskripsi[] {
  const dirapikan = items.map((item) => {
    if (!item.due) return item;
    const raw = item.due.raw ?? '';
    let due = { ...item.due };
    let needsCheck = item.needsCheck;
    let description = item.description;

    // 1. Guard "minggu kedua Januari" dsb. agar tidak jatuh ke bulan sebelumnya
    if (RE_MINGGU_KE_BULAN_LLM.test(raw)) {
      due = { ...due, iso: '', resolved: false, approx: true };
      needsCheck = true;
      return { ...item, due, needsCheck };
    }

    // 2. Pastikan waktu sore/malam/EOD tidak menjadi pagi/09:00
    if (due.resolved && due.iso) {
      const mWaktu = RE_WAKTU_SORE_MALAM_LLM.exec(raw);
      if (mWaktu) {
        const jamRaw = Number(mWaktu[2] ?? mWaktu[4]);
        const menitRaw = Number(mWaktu[3] ?? mWaktu[5] ?? 0);
        if (jamRaw >= 1 && jamRaw <= 11 && menitRaw >= 0 && menitRaw <= 59) {
          due = { ...due, iso: setJamLokalPadaIso(due.iso, jamRaw + 12, menitRaw, tz) };
        }
      } else if (/\b(?:eod|end\s+of\s+day)\b/i.test(raw)) {
        due = { ...due, iso: setJamLokalPadaIso(due.iso, 17, 0, tz), approx: true };
      } else {
        const mJam24 = /\b(?:pukul|jam)\s*(1[3-9]|2[0-3])[.:](\d{2})\b/i.exec(raw);
        if (mJam24) {
          due = {
            ...due,
            iso: setJamLokalPadaIso(due.iso, Number(mJam24[1]), Number(mJam24[2]), tz),
          };
        }
      }

      // 3. Validasi kewajaran tahun terhadap acuan
      const cekWajar = validasiTanggalWajar(due.iso, anchorIso);
      if (cekWajar.perluDicek) {
        needsCheck = true;
      }
    }

    // 4. Tandai rentang tanggal pendaftaran "A sampai B"
    if (RE_RENTANG_A_SAMPAI_B_LLM.test(raw)) {
      needsCheck = true;
      const catatanRentang = `Rentang tanggal: ${raw} (periksa tanggal tutup).`;
      if (!description) description = catatanRentang;
      else if (!description.toLowerCase().includes('rentang tanggal')) {
        description = `${description} ${catatanRentang}`.slice(0, 300);
      }
    }

    return {
      ...item,
      due,
      needsCheck,
      ...(description ? { description } : {}),
    };
  });

  return deduplikasiItemLintasSegmen(dirapikan, {
    ambangJaccard: 0.58,
    ambangCosine: 0.68,
    aktifPaksa: dirapikan.length >= 2,
  }) as ItemEkstraksiDenganDeskripsi[];
}

/**
 * Menjalankan ekstraksi penuh menggunakan daftar model penyedia (maks. 3 slot berurutan)
 * dengan circuit breaker otomatis dan verifikasi ketat anti-halusinasi.
 */
export async function jalankanEkstraksiLlmUtama(params: {
  db: BasisDataNotula;
  workspaceId: string;
  encryptionKey: string;
  allowLocalLlmUrl: boolean;
  envLlm?: OpsiEnvLlmServer;
  segmenList: SegmenTerurai[];
  people: OrangKonteks[];
  tz: string;
  anchorIso: string;
  projectContext?: KonteksProyekNlp;
  konteksDokumen?: string;
  fetchFn?: FetchLlmFn;
}): Promise<HasilLlmUtama> {
  const mulai = performance.now();
  const [setting] = await params.db
    .select()
    .from(aiSettings)
    .where(eq(aiSettings.workspace_id, params.workspaceId))
    .limit(1);

  if (!setting || setting.mode === 'off') {
    return {
      berhasil: false,
      items: [],
      llmCalls: 0,
      llmMs: 0,
      alasanFallback: 'unconfigured',
    };
  }

  const kandidatList = await muatKandidatPenyedia({
    db: params.db,
    workspaceId: params.workspaceId,
    encryptionKey: params.encryptionKey,
    setting,
    envLlm: params.envLlm,
  });

  if (kandidatList.length === 0) {
    return {
      berhasil: false,
      items: [],
      llmCalls: 0,
      llmMs: 0,
      alasanFallback: 'unconfigured',
    };
  }

  const budgetRepo = new BudgetLlmRepository(params.db);
  if (!(await budgetRepo.masihAdaKuota(params.workspaceId))) {
    return {
      berhasil: false,
      items: [],
      llmCalls: 0,
      llmMs: 0,
      alasanFallback: 'budget_exhausted',
    };
  }

  const chunks = pecahChunkSegmen(params.segmenList);
  if (chunks.length > MAKS_PANGGILAN_PER_SUMBER) {
    return {
      berhasil: false,
      items: [],
      llmCalls: 0,
      llmMs: 0,
      alasanFallback: 'chunk_limit',
    };
  }

  const cacheRepo = new CacheLlmRepository(params.db);
  const fetchFn = params.fetchFn ?? fetch;
  const redactPii = Boolean(setting.redact_pii);
  const hashOrang = hashDaftarOrang(params.people);
  const konteksProyek = params.projectContext
    ? `${params.projectContext.name ?? ''} (${params.projectContext.category ?? ''}) - ${(params.projectContext.focusSummary ?? '').slice(0, 200)}`.trim()
    : '';
  const daftarAnggota = params.people.map((p) =>
    p.aliases && p.aliases.length > 0 ? `${p.displayName} (${p.aliases.join(', ')})` : p.displayName,
  );
  const petaSegmen = new Map(params.segmenList.map((s) => [s.idx, s]));

  let totalLlmCalls = 0;
  let alasanTerakhir: AlasanFallbackLlm = 'unconfigured';

  for (const kandidat of kandidatList) {
    const itemsKandidat: ItemEkstraksi[] = [];
    let gagalPenyediaIni = false;
    let adaPanggilanLive = false;

    for (const chunk of chunks) {
      const teksChunk = chunk
        .map((s) => {
          const isi = siapkanTeksAmanLlm(s.text, redactPii);
          return s.speaker_label
            ? `[seg #${s.idx}] ${s.speaker_label}: ${isi}`
            : `[seg #${s.idx}] ${isi}`;
        })
        .join('\n');

      const konteksDokumenAman = params.konteksDokumen
        ? siapkanTeksAmanLlm(params.konteksDokumen.slice(0, 4000), redactPii)
        : '';
      const bagianKonteksDokumen = konteksDokumenAman ? `\n${konteksDokumenAman}` : '';
      const kunciCache = buatKunciCacheLlm(
        `${params.anchorIso.slice(0, 10)}\n${params.tz}\n${hashOrang}${bagianKonteksDokumen}\n${teksChunk}`,
        kandidat.model,
        'llm_first:v2.3',
      );

      let keluaran = await cacheRepo.ambilJson<KeluaranLlmUtama>(kunciCache);
      if (keluaran) {
        await budgetRepo.catatCacheHit(params.workspaceId);
      } else {
        if (!(await budgetRepo.masihAdaKuota(params.workspaceId))) {
          return {
            berhasil: false,
            items: [],
            llmCalls: totalLlmCalls,
            llmMs: Number((performance.now() - mulai).toFixed(2)),
            alasanFallback: 'budget_exhausted',
          };
        }
        try {
          const resp = await panggilDenganSatuRetry(
            {
              baseUrl: kandidat.baseUrl,
              model: kandidat.model,
              apiKey: kandidat.apiKey,
              allowLocalLlmUrl: params.allowLocalLlmUrl,
              teksChunk,
              anchorIso: params.anchorIso,
              tz: params.tz,
              daftarAnggota,
              konteksProyek,
              ...(konteksDokumenAman ? { konteksDokumen: konteksDokumenAman } : {}),
            },
            fetchFn,
          );
          keluaran = resp.keluaran;
          totalLlmCalls += 1;
          adaPanggilanLive = true;
          await budgetRepo.catatPanggilan(params.workspaceId, resp.tokensIn, resp.tokensOut);
          await cacheRepo.simpanJson(kunciCache, keluaran);
        } catch (err) {
          alasanTerakhir = err instanceof GalatPanggilanLlm ? err.alasan : 'invalid_response';
          await catatGagalPenyedia(params.db, kandidat, alasanTerakhir);
          gagalPenyediaIni = true;
          break;
        }
      }

      itemsKandidat.push(
        ...bangunItemsDariKeluaran(
          keluaran,
          petaSegmen,
          params.people,
          params.anchorIso,
          params.tz,
          params.projectContext,
        ),
      );
    }

    if (!gagalPenyediaIni) {
      if (adaPanggilanLive) {
        await catatSuksesPenyedia(params.db, kandidat.id);
      }
      return {
        berhasil: true,
        items: rapikanPascaProsesLlm(deduplikasiOverlap(itemsKandidat), params.anchorIso, params.tz),
        llmCalls: totalLlmCalls,
        llmMs: Number((performance.now() - mulai).toFixed(2)),
      };
    }
  }

  return {
    berhasil: false,
    items: [],
    llmCalls: totalLlmCalls,
    llmMs: Number((performance.now() - mulai).toFixed(2)),
    alasanFallback: alasanTerakhir,
  };
}
