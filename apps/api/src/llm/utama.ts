import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import {
  ATURAN_ID,
  resolveDates,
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
import { aiSettings } from '../db/schema.js';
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

export interface HasilLlmUtama {
  berhasil: boolean;
  items: ItemEkstraksi[];
  llmCalls: number;
  llmMs: number;
  alasanFallback?: AlasanFallbackLlm;
}

const MAKS_SEGMEN_PER_CHUNK = 30;
const MAKS_KARAKTER_PER_CHUNK = 6000;
const OVERLAP_SEGMEN_CHUNK = 3;
const TIMEOUT_LLM_UTAMA_MS = 25_000;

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
    .sort()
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
  },
  fetchFn: FetchLlmFn,
): Promise<{ keluaran: KeluaranLlmUtama; tokensIn: number; tokensOut: number }> {
  let urlValid: URL;
  try {
    urlValid = await validasiBaseUrlLlm(params.baseUrl, params.allowLocalLlmUrl);
  } catch {
    throw new GalatPanggilanLlm('unconfigured', false, 'URL layanan tidak valid.');
  }

  const endpoint = `${urlValid.toString().replace(/\/+$/, '')}/chat/completions`;
  const sistem = [
    'Kamu asisten ekstraksi catatan kerja dan notulen Bahasa Indonesia.',
    `Waktu acuan pesan: ${formatWaktuAcuan(params.anchorIso, params.tz)}.`,
    'Ekstrak HANYA item nyata (task, decision, question, note) dari segmen [seg #N] yang diberikan.',
    'Jangan mengarang item atau ID segmen yang tidak ada. Abaikan basa-basi, candaan, dan kabar lampau.',
    'Jawab HANYA JSON valid berbentuk:',
    '{"items":[{"kind":"task|decision|question|note","title":"ringkas <=80 kar","assignee_name":string|null,"due_text":string|null,"confidence":0.0-1.0,"evidenceSegmentIds":[number],"evidenceQuote":"kutipan singkat <=180 kar"}]}',
  ].join(' ');

  const pengguna = JSON.stringify({
    konteks_proyek: params.konteksProyek,
    anggota_proyek: params.daftarAnggota,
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

/**
 * Menjalankan ekstraksi penuh menggunakan layanan eksternal/lokal (mode LLM Utama)
 * dengan verifikasi ketat anti-halusinasi dan alasan fallback terstruktur bila gagal.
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

  const baseUrl = setting.base_url?.trim() || params.envLlm?.baseUrl?.trim() || '';
  const model = setting.model?.trim() || params.envLlm?.model?.trim() || '';

  let apiKey: string | null = null;
  if (setting.api_key_enc) {
    try {
      apiKey = dekripsiKunciApi(setting.api_key_enc, params.encryptionKey);
    } catch {
      return {
        berhasil: false,
        items: [],
        llmCalls: 0,
        llmMs: 0,
        alasanFallback: 'auth_error',
      };
    }
  } else if (params.envLlm?.apiKey?.trim()) {
    apiKey = params.envLlm.apiKey.trim();
  }

  if (!baseUrl || !model) {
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

  let llmCalls = 0;
  const itemsKandidat: ItemEkstraksi[] = [];

  for (const chunk of chunks) {
    const teksChunk = chunk
      .map((s) => {
        const isi = siapkanTeksAmanLlm(s.text, redactPii);
        return s.speaker_label ? `[seg #${s.idx}] ${s.speaker_label}: ${isi}` : `[seg #${s.idx}] ${isi}`;
      })
      .join('\n');

    const kunciCache = buatKunciCacheLlm(
      `${params.anchorIso.slice(0, 10)}\n${params.tz}\n${hashOrang}\n${teksChunk}`,
      model,
      'llm_first:v2.0',
    );

    let keluaran = await cacheRepo.ambilJson<KeluaranLlmUtama>(kunciCache);
    if (keluaran) {
      await budgetRepo.catatCacheHit(params.workspaceId);
    } else {
      if (!(await budgetRepo.masihAdaKuota(params.workspaceId))) {
        return {
          berhasil: false,
          items: [],
          llmCalls,
          llmMs: Number((performance.now() - mulai).toFixed(2)),
          alasanFallback: 'budget_exhausted',
        };
      }
      try {
        const resp = await panggilDenganSatuRetry(
          {
            baseUrl,
            model,
            apiKey,
            allowLocalLlmUrl: params.allowLocalLlmUrl,
            teksChunk,
            anchorIso: params.anchorIso,
            tz: params.tz,
            daftarAnggota,
            konteksProyek,
          },
          fetchFn,
        );
        keluaran = resp.keluaran;
        llmCalls += 1;
        await budgetRepo.catatPanggilan(params.workspaceId, resp.tokensIn, resp.tokensOut);
        await cacheRepo.simpanJson(kunciCache, keluaran);
      } catch (err) {
        const alasan: AlasanFallbackLlm =
          err instanceof GalatPanggilanLlm ? err.alasan : 'invalid_response';
        return {
          berhasil: false,
          items: [],
          llmCalls,
          llmMs: Number((performance.now() - mulai).toFixed(2)),
          alasanFallback: alasan,
        };
      }
    }

    for (const rawItem of keluaran.items) {
      const segIdsValid = rawItem.evidenceSegmentIds.filter((id) => petaSegmen.has(id));
      if (segIdsValid.length === 0) {
        continue;
      }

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
      const pj = rawItem.kind === 'task' ? cocokkanPjProyek(rawItem.assignee_name, params.people) : null;

      let dueObj: ItemEkstraksi['due'] | undefined;
      let dueNeedsCheck = false;
      if (rawItem.due_text && rawItem.due_text.trim().length > 0) {
        const tidakLampau = !RE_MASA_LALU_TUGAS.test(rawItem.due_text);
        const hasilTgl = tidakLampau
          ? resolveDates(rawItem.due_text, {
              anchorIso: params.anchorIso,
              tz: params.tz,
              projectStartDate: params.projectContext?.startDate ?? null,
              projectEndDate: params.projectContext?.endDate ?? null,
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

      itemsKandidat.push({
        kind: rawItem.kind,
        title: rawItem.title.slice(0, 80),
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
  }

  return {
    berhasil: true,
    items: deduplikasiOverlap(itemsKandidat),
    llmCalls,
    llmMs: Number((performance.now() - mulai).toFixed(2)),
  };
}
