import { eq } from 'drizzle-orm';
import {
  resolveDates,
  type ItemEkstraksi,
  type KonteksProyekNlp,
  type OrangKonteks,
  type SegmenTerurai,
} from '@notula/nlp';
import type { BasisDataNotula } from '../db/client.js';
import { aiSettings } from '../db/schema.js';
import { dekripsiKunciApi } from '../infra/enkripsi-kunci.js';
import { panggilAdapterOpenAiCompatible, type FetchLlmFn } from './adapter.js';
import { BudgetLlmRepository, MAKS_PANGGILAN_PER_SUMBER } from './budget.js';
import { buatKunciCacheLlm, CacheLlmRepository } from './cache.js';
import { siapkanCuplikanLapis1 } from './redact.js';

export interface HasilPemurnianLapis1 {
  items: ItemEkstraksi[];
  llmCalls: number;
  llmMs: number;
  usedFallbackToRules: boolean;
}

function perluPemeriksaanLapis1(item: ItemEkstraksi): boolean {
  if (item.confidence >= 0.45 && item.confidence <= 0.75) return true;
  if (item.kind === 'task' && !item.assignee) return true;
  if (item.due && !item.due.resolved) return true;
  return false;
}

function bangunCuplikanSegmen(
  segmenList: SegmenTerurai[],
  segmentIdx: number,
  redactPii: boolean,
): string {
  const pos = segmenList.findIndex((s) => s.idx === segmentIdx);
  if (pos < 0) return '';
  const awal = Math.max(0, pos - 2);
  const akhir = Math.min(segmenList.length, pos + 2);
  const gabungan = segmenList
    .slice(awal, akhir)
    .map((s) => (s.speaker_label ? `${s.speaker_label}: ${s.text}` : s.text))
    .join(' | ');
  return siapkanCuplikanLapis1(gabungan, redactPii);
}

/**
 * Menjalankan pemeriksaan Lapis 1 opsional hanya untuk item zona ragu/tak lengkap
 * dengan proteksi kuota, cache, penyensoran PII, dan validasi anti-halusinasi.
 */
export async function jalankanPemeriksaanLapis1(params: {
  db: BasisDataNotula;
  workspaceId: string;
  encryptionKey: string;
  allowLocalLlmUrl: boolean;
  itemsLapis0: ItemEkstraksi[];
  segmenList: SegmenTerurai[];
  people: OrangKonteks[];
  participants: string[];
  tz: string;
  anchorIso: string;
  projectContext?: KonteksProyekNlp;
  fetchFn?: FetchLlmFn;
}): Promise<HasilPemurnianLapis1> {
  const [setting] = await params.db
    .select()
    .from(aiSettings)
    .where(eq(aiSettings.workspace_id, params.workspaceId))
    .limit(1);

  if (!setting || setting.mode === 'off' || !setting.base_url || !setting.model) {
    return { items: params.itemsLapis0, llmCalls: 0, llmMs: 0, usedFallbackToRules: false };
  }

  const budgetRepo = new BudgetLlmRepository(params.db);
  if (!(await budgetRepo.masihAdaKuota(params.workspaceId))) {
    return { items: params.itemsLapis0, llmCalls: 0, llmMs: 0, usedFallbackToRules: true };
  }

  let apiKey: string | null = null;
  if (setting.api_key_enc) {
    try {
      apiKey = dekripsiKunciApi(setting.api_key_enc, params.encryptionKey);
    } catch {
      return { items: params.itemsLapis0, llmCalls: 0, llmMs: 0, usedFallbackToRules: true };
    }
  }

  const cacheRepo = new CacheLlmRepository(params.db);
  const daftarNamaValid = new Set<string>();
  for (const p of params.people) {
    daftarNamaValid.add(p.displayName.toLowerCase());
    for (const al of p.aliases ?? []) daftarNamaValid.add(al.toLowerCase());
  }
  for (const part of params.participants) {
    daftarNamaValid.add(part.toLowerCase());
  }

  const mulai = performance.now();
  const hasilAkhir: ItemEkstraksi[] = [];
  let panggilanSumber = 0;
  let fallback = false;

  const konteksRingkas = params.projectContext
    ? `${params.projectContext.category ?? ''} - ${(params.projectContext.focusSummary ?? '').slice(0, 200)}`.trim()
    : '';
  const semuaNamaPeserta = Array.from(
    new Set([...params.people.map((p) => p.displayName), ...params.participants]),
  ).slice(0, 20);

  for (const item of params.itemsLapis0) {
    if (!perluPemeriksaanLapis1(item) || panggilanSumber >= MAKS_PANGGILAN_PER_SUMBER) {
      hasilAkhir.push(item);
      continue;
    }

    if (!(await budgetRepo.masihAdaKuota(params.workspaceId))) {
      fallback = true;
      hasilAkhir.push(item);
      continue;
    }

    const segIdx = item.evidence[0]?.segmentIdx ?? 1;
    const cuplikan = bangunCuplikanSegmen(params.segmenList, segIdx, Boolean(setting.redact_pii));
    if (!cuplikan) {
      hasilAkhir.push(item);
      continue;
    }

    const kunciCache = buatKunciCacheLlm(cuplikan, setting.model);
    let keluaran = await cacheRepo.ambil(kunciCache);

    if (keluaran) {
      await budgetRepo.catatCacheHit(params.workspaceId);
    } else {
      try {
        const resp = await panggilAdapterOpenAiCompatible(
          {
            baseUrl: setting.base_url,
            model: setting.model,
            apiKey,
            allowLocalLlmUrl: params.allowLocalLlmUrl,
            cuplikan,
            projectContext: konteksRingkas,
            peserta: semuaNamaPeserta,
            anchorIso: params.anchorIso,
          },
          params.fetchFn,
        );
        keluaran = resp.keluaran;
        panggilanSumber += 1;
        await budgetRepo.catatPanggilan(params.workspaceId, resp.tokensIn, resp.tokensOut);
        await cacheRepo.simpan(kunciCache, keluaran);
      } catch {
        // Kegagalan jaringan/validasi selalu fallback aman ke hasil Lapis 0.
        fallback = true;
        hasilAkhir.push(item);
        continue;
      }
    }

    if (!keluaran.is_actionable || keluaran.kind === 'other') {
      continue;
    }

    // Anti-halusinasi PJ: hanya terima assignee_name bila cocok peserta/alias yang valid.
    let assigneeTervalidasi = item.assignee;
    if (keluaran.assignee_name) {
      const kandidatLower = keluaran.assignee_name.trim().toLowerCase();
      if (daftarNamaValid.has(kandidatLower)) {
        const orgCocok = params.people.find(
          (p) =>
            p.displayName.toLowerCase() === kandidatLower ||
            (p.aliases ?? []).some((a) => a.toLowerCase() === kandidatLower),
        );
        assigneeTervalidasi = {
          personId: orgCocok?.id,
          name: orgCocok?.displayName ?? keluaran.assignee_name.trim(),
          reason: orgCocok ? 'name' : 'candidate_name',
        };
      }
    }

    // Anti-halusinasi tanggal: due_text selalu diselesaikan ulang oleh resolveDates() Lapis 0.
    let dueTervalidasi = item.due;
    if (keluaran.due_text && (!dueTervalidasi || !dueTervalidasi.resolved)) {
      const hasilTanggal = resolveDates(keluaran.due_text, {
        anchorIso: params.anchorIso,
        tz: params.tz,
      });
      if (hasilTanggal && hasilTanggal.resolved && hasilTanggal.iso) {
        dueTervalidasi = {
          iso: hasilTanggal.iso,
          approx: hasilTanggal.approx,
          raw: keluaran.due_text,
          resolved: true,
        };
      }
    }

    hasilAkhir.push({
      ...item,
      kind: keluaran.kind,
      title: keluaran.title.slice(0, 80),
      assignee: assigneeTervalidasi,
      due: dueTervalidasi,
      confidence: Math.max(item.confidence, keluaran.confidence),
      needsCheck: keluaran.confidence < 0.75,
      evidence: item.evidence,
      triggers: [...item.triggers, 'lapis1'],
    });
  }

  return {
    items: hasilAkhir,
    llmCalls: panggilanSumber,
    llmMs: Number((performance.now() - mulai).toFixed(2)),
    usedFallbackToRules: fallback,
  };
}
