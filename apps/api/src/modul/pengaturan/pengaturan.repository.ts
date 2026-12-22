import crypto from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { hapusSlashAkhir } from '../../infra/url.js';
import {
  MAKS_PENYEDIA_PEMERIKSAAN,
  type ExtractionStrategy,
  type HasilTesPenyediaDto,
  type MasukanPengaturanPemeriksaan,
  type MasukanTambahPenyediaPemeriksaan,
  type MasukanUbahPenyediaPemeriksaan,
  type PengaturanPemeriksaanDto,
  type PenyediaPemeriksaanDto,
  type ProcessingMode,
  type StatistikKuotaDto,
  type StatusPenyediaPemeriksaan,
} from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import type { BasisDataNotula } from '../../db/client.js';
import { aiSettings, llmProviders } from '../../db/schema.js';
import { dekripsiKunciApi, enkripsiKunciApi } from '../../infra/enkripsi-kunci.js';
import { GalatAplikasi } from '../../infra/error.js';
import { validasiBaseUrlLlm } from '../../infra/validasi-ssrf.js';
import { BudgetLlmRepository } from '../../llm/budget.js';

function normalisasiStatusPenyedia(row: typeof llmProviders.$inferSelect): StatusPenyediaPemeriksaan {
  if (row.status === 'disabled') return 'disabled';
  if (row.status === 'cooldown') {
    if (row.cooldown_until && new Date(row.cooldown_until).getTime() > Date.now()) {
      return 'cooldown';
    }
    return 'active';
  }
  return 'active';
}

function petakanPenyediaDto(row: typeof llmProviders.$inferSelect): PenyediaPemeriksaanDto {
  const statusAktual = normalisasiStatusPenyedia(row);
  return {
    id: row.id,
    slot: row.slot,
    label: row.label,
    base_url: row.base_url,
    model: row.model,
    has_api_key: Boolean(row.api_key_enc),
    is_enabled: Boolean(row.is_enabled),
    status: statusAktual,
    consecutive_failures: row.consecutive_failures,
    cooldown_until: statusAktual === 'cooldown' ? row.cooldown_until : null,
    last_error_code: statusAktual === 'active' ? null : row.last_error_code,
    last_error_message: statusAktual === 'active' ? null : row.last_error_message,
    last_checked_at: row.last_checked_at,
  };
}

function labelDefaultDariUrl(baseUrl: string, slot: number): string {
  try {
    const host = new URL(baseUrl).hostname.replace(/^api\./i, '');
    if (host) return host;
  } catch {
    // abaikan
  }
  return slot === 1 ? 'Model Utama' : `Cadangan ${slot - 1}`;
}

export class PengaturanRepository {
  private readonly budgetRepo: BudgetLlmRepository;

  constructor(private readonly db: BasisDataNotula) {
    this.budgetRepo = new BudgetLlmRepository(db);
  }

  async ambilPengaturanMentah(workspaceId: string) {
    const [row] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.workspace_id, workspaceId))
      .limit(1);
    return row;
  }

  async ambilPengaturan(workspaceId: string): Promise<PengaturanPemeriksaanDto> {
    const [row] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.workspace_id, workspaceId))
      .limit(1);

    if (!row) {
      return {
        mode: 'off',
        extraction_strategy: 'selective',
        base_url: null,
        model: null,
        has_api_key: Boolean(false),
        monthly_budget_usd: 5,
        redact_pii: true,
      };
    }

    return {
      mode: row.mode as ProcessingMode,
      extraction_strategy: (row.extraction_strategy === 'llm_first'
        ? 'llm_first'
        : 'selective') as ExtractionStrategy,
      base_url: row.base_url,
      model: row.model,
      has_api_key: Boolean(row.api_key_enc),
      monthly_budget_usd: row.monthly_budget_usd,
      redact_pii: Boolean(row.redact_pii),
    };
  }

  async simpanPengaturan(
    workspaceId: string,
    masukan: MasukanPengaturanPemeriksaan,
    env: KonfigurasiEnv,
  ): Promise<PengaturanPemeriksaanDto> {
    const [lama] = await this.db
      .select()
      .from(aiSettings)
      .where(eq(aiSettings.workspace_id, workspaceId))
      .limit(1);

    let baseUrlValid: string | null = masukan.base_url?.trim() || null;
    if (baseUrlValid) {
      const parsedUrl = await validasiBaseUrlLlm(baseUrlValid, env.ALLOW_LOCAL_LLM_URL);
      baseUrlValid = hapusSlashAkhir(parsedUrl.toString());
    }

    if (masukan.mode !== 'off' && !baseUrlValid && !env.LLM_BASE_URL) {
      const daftarPenyedia = await this.db
        .select({ id: llmProviders.id })
        .from(llmProviders)
        .where(eq(llmProviders.workspace_id, workspaceId))
        .limit(1);
      if (daftarPenyedia.length === 0 && !lama?.base_url) {
        // Izinkan menyimpan mode aktif terlebih dahulu; pengguna dapat menambah model di kartu Model Aktif.
        baseUrlValid = null;
      }
    }

    let apiKeyEnc = lama?.api_key_enc ?? null;
    if (masukan.api_key === null) {
      apiKeyEnc = null;
    } else if (typeof masukan.api_key === 'string' && masukan.api_key.trim().length > 0) {
      apiKeyEnc = enkripsiKunciApi(masukan.api_key.trim(), env.ENCRYPTION_KEY);
    }

    const sekarang = new Date().toISOString();
    await this.db
      .insert(aiSettings)
      .values({
        workspace_id: workspaceId,
        mode: masukan.mode,
        extraction_strategy: masukan.extraction_strategy,
        base_url: baseUrlValid,
        model: masukan.model?.trim() || null,
        api_key_enc: apiKeyEnc,
        monthly_budget_usd: masukan.monthly_budget_usd,
        redact_pii: masukan.redact_pii,
        updated_at: sekarang,
      })
      .onConflictDoUpdate({
        target: aiSettings.workspace_id,
        set: {
          mode: masukan.mode,
          extraction_strategy: masukan.extraction_strategy,
          base_url: baseUrlValid,
          model: masukan.model?.trim() || null,
          api_key_enc: apiKeyEnc,
          monthly_budget_usd: masukan.monthly_budget_usd,
          redact_pii: masukan.redact_pii,
          updated_at: sekarang,
        },
      });

    return this.ambilPengaturan(workspaceId);
  }

  async ambilKuota(workspaceId: string): Promise<StatistikKuotaDto> {
    return this.budgetRepo.ambilStatistikBulan(workspaceId);
  }

  async daftarPenyedia(workspaceId: string): Promise<PenyediaPemeriksaanDto[]> {
    let rows = await this.db
      .select()
      .from(llmProviders)
      .where(eq(llmProviders.workspace_id, workspaceId))
      .orderBy(asc(llmProviders.slot));

    if (rows.length === 0) {
      const legacy = await this.ambilPengaturanMentah(workspaceId);
      if (legacy?.base_url && legacy?.model) {
        const sekarang = new Date().toISOString();
        const [migrated] = await this.db
          .insert(llmProviders)
          .values({
            id: crypto.randomUUID(),
            workspace_id: workspaceId,
            slot: 1,
            label: labelDefaultDariUrl(legacy.base_url, 1),
            base_url: legacy.base_url,
            model: legacy.model,
            api_key_enc: legacy.api_key_enc,
            is_enabled: true,
            status: 'active',
            consecutive_failures: 0,
            cooldown_until: null,
            last_error_code: null,
            last_error_message: null,
            last_checked_at: null,
            created_at: sekarang,
            updated_at: sekarang,
          })
          .onConflictDoNothing()
          .returning();
        if (migrated) {
          rows = [migrated];
        }
      }
    }

    return rows.map(petakanPenyediaDto);
  }

  async tambahPenyedia(
    workspaceId: string,
    masukan: MasukanTambahPenyediaPemeriksaan,
    env: KonfigurasiEnv,
  ): Promise<PenyediaPemeriksaanDto> {
    const existing = await this.db
      .select()
      .from(llmProviders)
      .where(eq(llmProviders.workspace_id, workspaceId))
      .orderBy(asc(llmProviders.slot));

    if (existing.length >= MAKS_PENYEDIA_PEMERIKSAAN) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        `Maksimal ${MAKS_PENYEDIA_PEMERIKSAAN} model penyedia yang dapat disimpan.`,
      );
    }

    const usedSlots = new Set(existing.map((r) => r.slot));
    let slotKosong = 1;
    while (usedSlots.has(slotKosong) && slotKosong <= MAKS_PENYEDIA_PEMERIKSAAN) {
      slotKosong += 1;
    }

    const parsedUrl = await validasiBaseUrlLlm(masukan.base_url.trim(), env.ALLOW_LOCAL_LLM_URL);
    const baseUrlValid = hapusSlashAkhir(parsedUrl.toString());
    const apiKeyEnc =
      typeof masukan.api_key === 'string' && masukan.api_key.trim().length > 0
        ? enkripsiKunciApi(masukan.api_key.trim(), env.ENCRYPTION_KEY)
        : null;

    const sekarang = new Date().toISOString();
    const [baru] = await this.db
      .insert(llmProviders)
      .values({
        id: crypto.randomUUID(),
        workspace_id: workspaceId,
        slot: slotKosong,
        label: masukan.label?.trim() || labelDefaultDariUrl(baseUrlValid, slotKosong),
        base_url: baseUrlValid,
        model: masukan.model.trim(),
        api_key_enc: apiKeyEnc,
        is_enabled: masukan.is_enabled ?? true,
        status: 'active',
        consecutive_failures: 0,
        cooldown_until: null,
        last_error_code: null,
        last_error_message: null,
        last_checked_at: null,
        created_at: sekarang,
        updated_at: sekarang,
      })
      .returning();

    return petakanPenyediaDto(baru!);
  }

  async ubahPenyedia(
    workspaceId: string,
    providerId: string,
    masukan: MasukanUbahPenyediaPemeriksaan,
    env: KonfigurasiEnv,
  ): Promise<PenyediaPemeriksaanDto> {
    const [lama] = await this.db
      .select()
      .from(llmProviders)
      .where(and(eq(llmProviders.id, providerId), eq(llmProviders.workspace_id, workspaceId)))
      .limit(1);

    if (!lama) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Model penyedia tidak ditemukan.');
    }

    let baseUrlValid = lama.base_url;
    let kredensialBerubah = false;
    if (masukan.base_url !== undefined) {
      const parsedUrl = await validasiBaseUrlLlm(masukan.base_url.trim(), env.ALLOW_LOCAL_LLM_URL);
      baseUrlValid = hapusSlashAkhir(parsedUrl.toString());
      if (baseUrlValid !== lama.base_url) kredensialBerubah = true;
    }

    let modelBaru = lama.model;
    if (masukan.model !== undefined) {
      modelBaru = masukan.model.trim();
      if (modelBaru !== lama.model) kredensialBerubah = true;
    }

    let apiKeyEnc = lama.api_key_enc;
    if (masukan.api_key === null) {
      apiKeyEnc = null;
      kredensialBerubah = true;
    } else if (typeof masukan.api_key === 'string' && masukan.api_key.trim().length > 0) {
      apiKeyEnc = enkripsiKunciApi(masukan.api_key.trim(), env.ENCRYPTION_KEY);
      kredensialBerubah = true;
    }

    let slotBaru = lama.slot;
    if (masukan.slot !== undefined && masukan.slot !== lama.slot) {
      const [bentrok] = await this.db
        .select()
        .from(llmProviders)
        .where(
          and(eq(llmProviders.workspace_id, workspaceId), eq(llmProviders.slot, masukan.slot)),
        )
        .limit(1);
      const sekarangSwap = new Date().toISOString();
      if (bentrok) {
        await this.db
          .update(llmProviders)
          .set({ slot: 99, updated_at: sekarangSwap })
          .where(eq(llmProviders.id, bentrok.id));
        await this.db
          .update(llmProviders)
          .set({ slot: masukan.slot, updated_at: sekarangSwap })
          .where(eq(llmProviders.id, lama.id));
        await this.db
          .update(llmProviders)
          .set({ slot: lama.slot, updated_at: sekarangSwap })
          .where(eq(llmProviders.id, bentrok.id));
      }
      slotBaru = masukan.slot;
    }

    const sekarang = new Date().toISOString();
    const [diubah] = await this.db
      .update(llmProviders)
      .set({
        label: masukan.label?.trim() || lama.label,
        base_url: baseUrlValid,
        model: modelBaru,
        api_key_enc: apiKeyEnc,
        slot: slotBaru,
        is_enabled: masukan.is_enabled ?? lama.is_enabled,
        ...(kredensialBerubah
          ? {
              status: 'active',
              consecutive_failures: 0,
              cooldown_until: null,
              last_error_code: null,
              last_error_message: null,
            }
          : {}),
        updated_at: sekarang,
      })
      .where(and(eq(llmProviders.id, providerId), eq(llmProviders.workspace_id, workspaceId)))
      .returning();

    return petakanPenyediaDto(diubah!);
  }

  async hapusPenyedia(workspaceId: string, providerId: string): Promise<void> {
    const [hapus] = await this.db
      .delete(llmProviders)
      .where(and(eq(llmProviders.id, providerId), eq(llmProviders.workspace_id, workspaceId)))
      .returning({ id: llmProviders.id });

    if (!hapus) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Model penyedia tidak ditemukan.');
    }

    const sisa = await this.db
      .select()
      .from(llmProviders)
      .where(eq(llmProviders.workspace_id, workspaceId))
      .orderBy(asc(llmProviders.slot));

    const sekarang = new Date().toISOString();
    for (let i = 0; i < sisa.length; i += 1) {
      const targetSlot = i + 1;
      if (sisa[i]!.slot !== targetSlot) {
        await this.db
          .update(llmProviders)
          .set({ slot: targetSlot, updated_at: sekarang })
          .where(eq(llmProviders.id, sisa[i]!.id));
      }
    }
  }

  async resetPenyedia(workspaceId: string, providerId: string): Promise<PenyediaPemeriksaanDto> {
    const sekarang = new Date().toISOString();
    const [diubah] = await this.db
      .update(llmProviders)
      .set({
        is_enabled: true,
        status: 'active',
        consecutive_failures: 0,
        cooldown_until: null,
        last_error_code: null,
        last_error_message: null,
        updated_at: sekarang,
      })
      .where(and(eq(llmProviders.id, providerId), eq(llmProviders.workspace_id, workspaceId)))
      .returning();

    if (!diubah) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Model penyedia tidak ditemukan.');
    }

    return petakanPenyediaDto(diubah);
  }

  async tesPenyedia(
    workspaceId: string,
    providerId: string,
    env: KonfigurasiEnv,
  ): Promise<HasilTesPenyediaDto> {
    const [row] = await this.db
      .select()
      .from(llmProviders)
      .where(and(eq(llmProviders.id, providerId), eq(llmProviders.workspace_id, workspaceId)))
      .limit(1);

    if (!row) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Model penyedia tidak ditemukan.');
    }

    const urlValid = await validasiBaseUrlLlm(row.base_url, env.ALLOW_LOCAL_LLM_URL);
    const endpoint = `${hapusSlashAkhir(urlValid.toString())}/chat/completions`;
    let apiKey: string | null = null;
    if (row.api_key_enc) {
      try {
        apiKey = dekripsiKunciApi(row.api_key_enc, env.ENCRYPTION_KEY);
      } catch {
        apiKey = null;
      }
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const mulai = performance.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    const sekarang = new Date().toISOString();

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          model: row.model,
          max_tokens: 16,
          messages: [{ role: 'user', content: 'Balas: ok' }],
        }),
      });
      const latencyMs = Number((performance.now() - mulai).toFixed(2));

      if (res.ok) {
        const [updated] = await this.db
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
          .where(eq(llmProviders.id, row.id))
          .returning();
        return {
          ok: true,
          latency_ms: latencyMs,
          status: 'active',
          message: 'Koneksi berhasil dan model siap dipakai.',
          provider: petakanPenyediaDto(updated!),
        };
      }

      let statusBaru: StatusPenyediaPemeriksaan = 'active';
      let kode = 'invalid_response';
      let pesan = 'Layanan belum dapat merespons dengan benar.';
      let cooldownUntil: string | null = null;

      if (res.status === 401 || res.status === 403) {
        statusBaru = 'disabled';
        kode = 'auth_error';
        pesan = 'Kunci akses ditolak. Periksa kembali kunci yang tersimpan.';
      } else if (res.status === 429) {
        statusBaru = 'cooldown';
        kode = 'rate_limit';
        pesan = 'Batas pemakaian sementara tercapai. Model diistirahatkan sementara.';
        cooldownUntil = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      } else if (res.status === 402) {
        statusBaru = 'cooldown';
        kode = 'payment_required';
        pesan = 'Kuota model ini sedang habis atau berbayar. Model diistirahatkan sementara.';
        cooldownUntil = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();
      }

      const [updated] = await this.db
        .update(llmProviders)
        .set({
          status: statusBaru,
          consecutive_failures: row.consecutive_failures + 1,
          cooldown_until: cooldownUntil,
          last_error_code: kode,
          last_error_message: pesan,
          last_checked_at: sekarang,
          updated_at: sekarang,
        })
        .where(eq(llmProviders.id, row.id))
        .returning();

      return {
        ok: false,
        latency_ms: latencyMs,
        status: statusBaru,
        message: pesan,
        provider: petakanPenyediaDto(updated!),
      };
    } catch (err) {
      const latencyMs = Number((performance.now() - mulai).toFixed(2));
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      const pesan = isTimeout
        ? 'Waktu tunggu habis saat menghubungi server model.'
        : 'Gagal menghubungi alamat server model.';
      const [updated] = await this.db
        .update(llmProviders)
        .set({
          last_error_code: isTimeout ? 'timeout' : 'network_error',
          last_error_message: pesan,
          last_checked_at: sekarang,
          updated_at: sekarang,
        })
        .where(eq(llmProviders.id, row.id))
        .returning();
      return {
        ok: false,
        latency_ms: latencyMs,
        status: normalisasiStatusPenyedia(updated!),
        message: pesan,
        provider: petakanPenyediaDto(updated!),
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
