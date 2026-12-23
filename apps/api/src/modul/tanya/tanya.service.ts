import { z } from 'zod';
import type {
  SitasiDokumenDto,
  SitasiSegmenDto,
  TanyaProyekInput,
  TanyaProyekResponDto,
} from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import { dekripsiKunciApi } from '../../infra/enkripsi-kunci.js';
import { GalatAplikasi } from '../../infra/error.js';
import { sensorPiiTeks } from '../../infra/sensor-pii.js';
import { validasiBaseUrlLlm } from '../../infra/validasi-ssrf.js';
import { hapusSlashAkhir } from '../../infra/url.js';
import type { FetchLlmFn } from '../../llm/adapter.js';
import type { BudgetLlmRepository } from '../../llm/budget.js';
import type { PengaturanRepository } from '../pengaturan/pengaturan.repository.js';
import type {
  BarisChunkDokumenTanya,
  BarisSegmenCocok,
  TanyaRepository,
} from './tanya.repository.js';

const skemaResponLlmTanya = z.object({
  answer: z.string().trim().min(1),
  cited_indices: z.array(z.number().int().nonnegative()).optional().default([]),
});

function potongKutipan(teks: string, maks = 240): string {
  const bersih = teks.replace(/\s+/g, ' ').trim();
  if (bersih.length <= maks) return bersih;
  return `${bersih.slice(0, maks - 3)}...`;
}

function susunJawabanEkstraktif(
  sitasi: SitasiSegmenDto[],
  sitasiDokumen: SitasiDokumenDto[],
): string {
  const bagian: string[] = [];
  for (const s of sitasi.slice(0, 3)) {
    const nomor = `#${String(s.segment_idx).padStart(3, '0')}`;
    const pembicara = s.speaker_label ? `${s.speaker_label}: ` : '';
    bagian.push(`[${nomor} · ${s.source_title}] ${pembicara}"${s.quote}"`);
  }
  for (const d of sitasiDokumen.slice(0, 3)) {
    const hal = d.page_number ? `hal. ${d.page_number}` : d.element_type;
    bagian.push(`[Dokumen · ${d.filename} (${hal})] "${d.quote}"`);
  }
  const total = sitasi.length + sitasiDokumen.length;
  return `Ditemukan ${total} kutipan catatan & dokumen yang relevan:\n${bagian.join('\n')}`;
}

export class TanyaService {
  constructor(
    private readonly tanyaRepo: TanyaRepository,
    private readonly pengaturanRepo: PengaturanRepository,
    private readonly budgetRepo: BudgetLlmRepository,
    private readonly env: KonfigurasiEnv,
    private readonly fetchLlm: FetchLlmFn = globalThis.fetch,
  ) {}

  async tanyaProyek(
    workspaceId: string,
    projectId: string,
    input: TanyaProyekInput,
  ): Promise<TanyaProyekResponDto> {
    const proyek = await this.tanyaRepo.ambilProyekAktif(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }

    const [barisCocok, barisDokumen]: [BarisSegmenCocok[], BarisChunkDokumenTanya[]] =
      await Promise.all([
        this.tanyaRepo.cariSegmenRelevan(
          workspaceId,
          projectId,
          input.question,
          input.max_sources,
        ),
        this.tanyaRepo.cariChunkDokumenRelevan(
          workspaceId,
          projectId,
          input.question,
          Math.min(4, input.max_sources),
        ),
      ]);

    if (barisCocok.length === 0 && barisDokumen.length === 0) {
      return {
        answer:
          'Belum ditemukan catatan atau kutipan dokumen yang cocok di proyek ini. Pastikan sumber atau dokumen pendukung sudah terindeks, atau coba kata kunci lain.',
        mode: 'extractive',
        citations: [],
        document_citations: [],
        total_matched: 0,
      };
    }

    const sitasi: SitasiSegmenDto[] = barisCocok.map((b) => ({
      source_id: b.source_id,
      source_title: b.source_title,
      segment_id: b.segment_id,
      segment_idx: b.segment_idx,
      speaker_label: b.speaker_label,
      quote: potongKutipan(b.text),
    }));

    const sitasiDokumen: SitasiDokumenDto[] = barisDokumen.map((d) => ({
      document_id: d.document_id,
      filename: d.filename,
      chunk_id: d.chunk_id,
      page_number: d.page_number,
      element_type: d.element_type,
      caption_or_heading: d.caption_or_heading,
      visual_summary_status: d.visual_summary_status,
      quote: potongKutipan(d.content_text),
    }));

    const totalCocok = sitasi.length + sitasiDokumen.length;
    const jawabanEkstraktif = susunJawabanEkstraktif(sitasi, sitasiDokumen);
    const pengaturan = await this.pengaturanRepo.ambilPengaturanMentah(workspaceId);

    if (
      !pengaturan ||
      pengaturan.mode === 'off' ||
      !pengaturan.base_url ||
      !(await this.budgetRepo.masihAdaKuota(workspaceId))
    ) {
      return {
        answer: jawabanEkstraktif,
        mode: 'extractive',
        citations: sitasi,
        document_citations: sitasiDokumen,
        total_matched: totalCocok,
      };
    }

    try {
      const urlAman = await validasiBaseUrlLlm(pengaturan.base_url, this.env.ALLOW_LOCAL_LLM_URL);
      const endpoint = `${hapusSlashAkhir(urlAman.toString())}/chat/completions`;
      const apiKey = pengaturan.api_key_enc
        ? dekripsiKunciApi(pengaturan.api_key_enc, this.env.ENCRYPTION_KEY)
        : null;

      const redactPii = Boolean(pengaturan.redact_pii);
      const cuplikanTerkirim = sitasi.map((s) => {
        const teksAman = redactPii ? sensorPiiTeks(s.quote) : s.quote;
        const pembicara = s.speaker_label ? `${s.speaker_label}: ` : '';
        return {
          segment_idx: s.segment_idx,
          source_title: s.source_title,
          text: `${pembicara}${teksAman}`,
        };
      });

      const dokumenTerkirim = sitasiDokumen.map((d) => ({
        filename: d.filename,
        page_number: d.page_number,
        element_type: d.element_type,
        text: redactPii ? sensorPiiTeks(d.quote) : d.quote,
      }));

      const sistem = [
        'Kamu merangkum jawaban ringkas Bahasa Indonesia HANYA dari daftar cuplikan segmen rapat dan potongan dokumen pendukung proyek.',
        'Dilarang mengarang fakta di luar cuplikan.',
        'Jawab HANYA JSON valid: {"answer":string,"cited_indices":number[]}.',
        'cited_indices berisi segment_idx yang benar-benar dipakai.',
      ].join(' ');

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const res = await this.fetchLlm(endpoint, {
        method: 'POST',
        headers,
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          model: pengaturan.model ?? 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: sistem },
            {
              role: 'user',
              content: JSON.stringify({
                proyek: proyek.name,
                pertanyaan: input.question,
                cuplikan: cuplikanTerkirim,
                dokumen_pendukung: dokumenTerkirim,
              }),
            },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const body = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };

      const konten = body.choices?.[0]?.message?.content;
      if (!konten) throw new Error('Konten kosong');
      const parsed = skemaResponLlmTanya.parse(JSON.parse(konten));

      await this.budgetRepo.catatPanggilan(
        workspaceId,
        body.usage?.prompt_tokens ?? 120,
        body.usage?.completion_tokens ?? 60,
      );

      // Pastikan indeks sitasi yang dikembalikan benar-benar ada pada segmen terkirim.
      const indeksValid = new Set(sitasi.map((s) => s.segment_idx));
      const sitasiTerpilih = parsed.cited_indices
        .filter((idx) => indeksValid.has(idx))
        .map((idx) => sitasi.find((s) => s.segment_idx === idx)!)
        .filter(Boolean);

      return {
        answer: parsed.answer,
        mode: 'assisted',
        citations: sitasiTerpilih.length > 0 ? sitasiTerpilih : sitasi,
        document_citations: sitasiDokumen,
        total_matched: totalCocok,
      };
    } catch {
      return {
        answer: jawabanEkstraktif,
        mode: 'extractive',
        citations: sitasi,
        document_citations: sitasiDokumen,
        total_matched: totalCocok,
      };
    }
  }
}
