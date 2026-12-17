import { eq } from 'drizzle-orm';
import type {
  ExtractionStrategy,
  MasukanPengaturanPemeriksaan,
  PengaturanPemeriksaanDto,
  ProcessingMode,
  StatistikKuotaDto,
} from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import type { BasisDataNotula } from '../../db/client.js';
import { aiSettings } from '../../db/schema.js';
import { enkripsiKunciApi } from '../../infra/enkripsi-kunci.js';
import { GalatAplikasi } from '../../infra/error.js';
import { validasiBaseUrlLlm } from '../../infra/validasi-ssrf.js';
import { BudgetLlmRepository } from '../../llm/budget.js';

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
    if (masukan.mode !== 'off') {
      if (!baseUrlValid && !env.LLM_BASE_URL) {
        throw new GalatAplikasi(
          400,
          'VALIDASI_GAGAL',
          'Alamat server pemeriksaan lanjutan wajib diisi saat mode aktif.',
        );
      }
      if (baseUrlValid) {
        const parsedUrl = await validasiBaseUrlLlm(baseUrlValid, env.ALLOW_LOCAL_LLM_URL);
        baseUrlValid = parsedUrl.toString().replace(/\/+$/, '');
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
}
