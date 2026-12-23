import { extractText, getDocumentProxy } from 'unpdf';
import { GalatAplikasi } from '../../infra/error.js';
import { dekripsiKunciApi } from '../../infra/enkripsi-kunci.js';
import { sensorPiiTeks } from '../../infra/sensor-pii.js';
import { hapusSlashAkhir } from '../../infra/url.js';
import { validasiBaseUrlLlm } from '../../infra/validasi-ssrf.js';
import type { FetchLlmFn } from '../../llm/adapter.js';
import type { BudgetLlmRepository } from '../../llm/budget.js';
import type { PengaturanRepository } from '../pengaturan/pengaturan.repository.js';
import { bacaDimensiGambar, type MimeDokumenDiizinkan } from './validasi-file.js';

export type ElementTypeDokumen = 'text' | 'table' | 'image' | 'chart' | 'equation';
export type VisualSummaryStatus = 'not_needed' | 'described' | 'needs_vlm';
export type ExtractionStatusDokumen = 'completed' | 'partial_no_vlm' | 'failed';
export type ParserModeDokumen = 'local_text' | 'vlm_enriched' | 'rag_sidecar';

export interface ChunkEkstraksi {
  pageNumber: number | null;
  chunkIndex: number;
  elementType: ElementTypeDokumen;
  captionOrHeading: string | null;
  contentText: string;
  visualSummaryStatus: VisualSummaryStatus;
  metadataJson: Record<string, unknown>;
}

export interface HasilParseDokumen {
  pageCount: number | null;
  extractionStatus: ExtractionStatusDokumen;
  parserMode: ParserModeDokumen;
  chunks: ChunkEkstraksi[];
  errorMessage?: string | null;
}

export interface InputParseDokumen {
  buffer: Buffer;
  filename: string;
  mimeType: MimeDokumenDiizinkan;
  maxPdfPages: number;
}

export interface DocumentParserAdapter {
  readonly nama: string;
  parse(input: InputParseDokumen): Promise<HasilParseDokumen>;
}

const MAKS_CHUNK_TEKS = 1800;

function adaPemisahSpasiLebar(baris: string): boolean {
  let spasiBerurutan = 0;
  for (const ch of baris) {
    if (ch === ' ') {
      spasiBerurutan += 1;
    } else if (spasiBerurutan >= 3) {
      return true;
    } else {
      spasiBerurutan = 0;
    }
  }
  return false;
}

function apakahBarisTabelHeuristik(teks: string): boolean {
  const baris = teks.split(/\r?\n/).filter((b) => b.trim().length > 0);
  if (baris.length < 2) return false;
  let jumlahKandidat = 0;
  for (const b of baris) {
    if (b.includes('|') || b.includes('\t') || adaPemisahSpasiLebar(b)) {
      jumlahKandidat += 1;
    }
  }
  return jumlahKandidat >= Math.max(2, Math.floor(baris.length * 0.4));
}

function pecahParagrafPanjang(teks: string, maxPanjang: number): string[] {
  const bersih = teks.trim();
  if (!bersih) return [];
  if (bersih.length <= maxPanjang) return [bersih];

  const hasil: string[] = [];
  let sisa = bersih;
  while (sisa.length > maxPanjang) {
    let potong = sisa.lastIndexOf('\n', maxPanjang);
    if (potong < maxPanjang * 0.4) {
      potong = sisa.lastIndexOf(' ', maxPanjang);
    }
    if (potong < maxPanjang * 0.4) {
      potong = maxPanjang;
    }
    hasil.push(sisa.slice(0, potong).trim());
    sisa = sisa.slice(potong).trim();
  }
  if (sisa.length > 0) hasil.push(sisa);
  return hasil;
}

function ekstrakCsvKeChunk(teks: string, filename: string): ChunkEkstraksi[] {
  const baris = teks
    .split(/\r?\n/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
  if (baris.length === 0) return [];

  const header = baris[0]!;
  const chunks: ChunkEkstraksi[] = [];
  const ukuranBlok = 25;
  for (let i = 1; i < Math.max(baris.length, 2); i += ukuranBlok) {
    const isi = baris.length > 1 ? [header, ...baris.slice(i, i + ukuranBlok)].join('\n') : header;
    chunks.push({
      pageNumber: null,
      chunkIndex: chunks.length,
      elementType: 'table',
      captionOrHeading: `Tabel CSV: ${filename} (baris ${i}-${Math.min(i + ukuranBlok - 1, Math.max(baris.length - 1, 1))})`,
      contentText: isi,
      visualSummaryStatus: 'not_needed',
      metadataJson: { format: 'csv', header },
    });
  }
  return chunks;
}

function ambilHeadingMarkdown(blok: string): string | null {
  for (const baris of blok.split(/\r?\n/)) {
    const trimmed = baris.trim();
    if (!trimmed.startsWith('#')) continue;
    let level = 0;
    while (level < trimmed.length && trimmed[level] === '#') {
      level += 1;
    }
    if (level >= 1 && level <= 4 && trimmed[level] === ' ') {
      const judul = trimmed.slice(level + 1).trim();
      if (judul) return judul.slice(0, 120);
    }
  }
  return null;
}

function adaSeparatorTabelMarkdown(blok: string): boolean {
  if (!blok.includes('|')) return false;
  for (const baris of blok.split(/\r?\n/)) {
    const trimmed = baris.trim();
    if (!trimmed.includes('|')) continue;
    const tanpaBatas = trimmed.replaceAll('|', '').replaceAll(':', '').replaceAll('-', '').replaceAll(' ', '');
    if (tanpaBatas.length === 0 && trimmed.includes('-')) {
      return true;
    }
  }
  return false;
}

function ekstrakMarkdownKeChunk(teks: string): ChunkEkstraksi[] {
  const blok = teks.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const chunks: ChunkEkstraksi[] = [];
  let headingAktif: string | null = null;

  for (const b of blok) {
    const heading = ambilHeadingMarkdown(b);
    if (heading) {
      headingAktif = heading;
    }

    const adalahTabel = adaSeparatorTabelMarkdown(b);
    for (const potongan of pecahParagrafPanjang(b, MAKS_CHUNK_TEKS)) {
      chunks.push({
        pageNumber: null,
        chunkIndex: chunks.length,
        elementType: adalahTabel ? 'table' : 'text',
        captionOrHeading: headingAktif,
        contentText: potongan,
        visualSummaryStatus: 'not_needed',
        metadataJson: { format: 'markdown' },
      });
    }
  }
  return chunks;
}

function ekstrakTeksPolosKeChunk(teks: string): ChunkEkstraksi[] {
  const chunks: ChunkEkstraksi[] = [];
  for (const potongan of pecahParagrafPanjang(teks, MAKS_CHUNK_TEKS)) {
    chunks.push({
      pageNumber: null,
      chunkIndex: chunks.length,
      elementType: apakahBarisTabelHeuristik(potongan) ? 'table' : 'text',
      captionOrHeading: null,
      contentText: potongan,
      visualSummaryStatus: 'not_needed',
      metadataJson: { format: 'plain_text' },
    });
  }
  return chunks;
}

async function ekstrakPdfLokal(buffer: Buffer, maxPdfPages: number): Promise<HasilParseDokumen> {
  const data = new Uint8Array(buffer);
  const pdf = await getDocumentProxy(data);
  try {
    const jumlahHalaman = pdf.numPages;
    if (jumlahHalaman > maxPdfPages) {
      throw new GalatAplikasi(
        413,
        'MUATAN_TERLALU_BESAR',
        `Jumlah halaman PDF (${jumlahHalaman}) melebihi batas maksimum ${maxPdfPages} halaman.`,
      );
    }

    const hasilTeks = await extractText(pdf, { mergePages: false });
    const teksPerHalaman = Array.isArray(hasilTeks.text) ? hasilTeks.text : [hasilTeks.text];
    const chunks: ChunkEkstraksi[] = [];
    let adaHalamanNeedsVlm = false;

    for (let i = 0; i < jumlahHalaman; i += 1) {
      const pageNumber = i + 1;
      const teksHalaman = (teksPerHalaman[i] ?? '').trim();

      if (teksHalaman.length < 25) {
        adaHalamanNeedsVlm = true;
        chunks.push({
          pageNumber,
          chunkIndex: chunks.length,
          elementType: 'image',
          captionOrHeading: `Halaman ${pageNumber} (minim teks / kemungkinan gambar atau pindaian)`,
          contentText:
            teksHalaman ||
            `Halaman ${pageNumber} memiliki sedikit atau tanpa teks terdeteksi. Aktifkan model visual (VLM) untuk mendeskripsikan isi gambar/grafik pada halaman ini.`,
          visualSummaryStatus: 'needs_vlm',
          metadataJson: { format: 'pdf', low_text_page: true },
        });
        continue;
      }

      const elemen: ElementTypeDokumen = apakahBarisTabelHeuristik(teksHalaman) ? 'table' : 'text';
      for (const potongan of pecahParagrafPanjang(teksHalaman, MAKS_CHUNK_TEKS)) {
        chunks.push({
          pageNumber,
          chunkIndex: chunks.length,
          elementType: elemen,
          captionOrHeading: `Halaman ${pageNumber}`,
          contentText: potongan,
          visualSummaryStatus: 'not_needed',
          metadataJson: { format: 'pdf', low_text_page: false },
        });
      }
    }

    return {
      pageCount: jumlahHalaman,
      extractionStatus: adaHalamanNeedsVlm ? 'partial_no_vlm' : 'completed',
      parserMode: 'local_text',
      chunks,
      errorMessage: null,
    };
  } finally {
    if ('destroy' in pdf && typeof pdf.destroy === 'function') {
      await (pdf.destroy as () => Promise<void>)();
    }
  }
}

export class LocalDocumentParserAdapter implements DocumentParserAdapter {
  readonly nama = 'local_text';

  async parse(input: InputParseDokumen): Promise<HasilParseDokumen> {
    if (input.mimeType === 'application/pdf') {
      return ekstrakPdfLokal(input.buffer, input.maxPdfPages);
    }

    if (
      input.mimeType === 'image/png' ||
      input.mimeType === 'image/jpeg' ||
      input.mimeType === 'image/webp'
    ) {
      const dimensi = bacaDimensiGambar(input.buffer, input.mimeType);
      const infoDimensi = dimensi ? `${dimensi.width}x${dimensi.height} px` : 'ukuran tidak diketahui';
      return {
        pageCount: 1,
        extractionStatus: 'partial_no_vlm',
        parserMode: 'local_text',
        chunks: [
          {
            pageNumber: 1,
            chunkIndex: 0,
            elementType: 'image',
            captionOrHeading: `Gambar: ${input.filename} (${infoDimensi})`,
            contentText: `Berkas gambar (${input.mimeType}, ${infoDimensi}). Belum dideskripsikan secara visual karena penyedia VLM belum aktif.`,
            visualSummaryStatus: 'needs_vlm',
            metadataJson: {
              format: 'image',
              mime_type: input.mimeType,
              ...(dimensi ? { width: dimensi.width, height: dimensi.height } : {}),
            },
          },
        ],
        errorMessage: null,
      };
    }

    const teks = input.buffer.toString('utf8');
    let chunks: ChunkEkstraksi[];
    if (input.mimeType === 'text/csv') {
      chunks = ekstrakCsvKeChunk(teks, input.filename);
    } else if (input.mimeType === 'text/markdown') {
      chunks = ekstrakMarkdownKeChunk(teks);
    } else {
      chunks = ekstrakTeksPolosKeChunk(teks);
    }

    return {
      pageCount: null,
      extractionStatus: 'completed',
      parserMode: 'local_text',
      chunks,
      errorMessage: null,
    };
  }
}

export class RagSidecarAdapter implements DocumentParserAdapter {
  readonly nama = 'rag_sidecar';

  constructor(
    private readonly serviceUrl: string,
    private readonly allowLocalUrl: boolean,
    private readonly fetchFn: FetchLlmFn = globalThis.fetch,
  ) {}

  async parse(input: InputParseDokumen): Promise<HasilParseDokumen> {
    const urlAman = await validasiBaseUrlLlm(this.serviceUrl, this.allowLocalUrl);
    const endpoint = `${hapusSlashAkhir(urlAman.toString())}/parse`;
    const res = await this.fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        filename: input.filename,
        mime_type: input.mimeType,
        data_base64: input.buffer.toString('base64'),
      }),
    });

    if (!res.ok) {
      throw new Error(`Sidecar RAG mengembalikan HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      page_count?: number | null;
      chunks?: Array<{
        page_number?: number | null;
        element_type?: ElementTypeDokumen;
        caption_or_heading?: string | null;
        content_text: string;
        visual_summary_status?: VisualSummaryStatus;
        metadata_json?: Record<string, unknown>;
      }>;
    };

    const chunks: ChunkEkstraksi[] = (data.chunks ?? []).map((c, idx) => ({
      pageNumber: c.page_number ?? null,
      chunkIndex: idx,
      elementType: c.element_type ?? 'text',
      captionOrHeading: c.caption_or_heading ?? null,
      contentText: c.content_text,
      visualSummaryStatus: c.visual_summary_status ?? 'not_needed',
      metadataJson: c.metadata_json ?? {},
    }));

    return {
      pageCount: data.page_count ?? null,
      extractionStatus: 'completed',
      parserMode: 'rag_sidecar',
      chunks,
      errorMessage: null,
    };
  }
}

export async function perkayaChunkGambarDenganVlm(params: {
  hasil: HasilParseDokumen;
  buffer: Buffer;
  mimeType: MimeDokumenDiizinkan;
  workspaceId: string;
  pengaturanRepo: PengaturanRepository;
  budgetRepo: BudgetLlmRepository;
  encryptionKey: string;
  allowLocalLlmUrl: boolean;
  fetchFn?: FetchLlmFn;
}): Promise<HasilParseDokumen> {
  const { hasil, mimeType, workspaceId } = params;
  if (
    !mimeType.startsWith('image/') ||
    !hasil.chunks.some((c) => c.visualSummaryStatus === 'needs_vlm')
  ) {
    return hasil;
  }

  const pengaturan = await params.pengaturanRepo.ambilPengaturanMentah(workspaceId);
  if (
    !pengaturan ||
    pengaturan.mode === 'off' ||
    !pengaturan.base_url ||
    !(await params.budgetRepo.masihAdaKuota(workspaceId))
  ) {
    return hasil;
  }

  try {
    const urlAman = await validasiBaseUrlLlm(pengaturan.base_url, params.allowLocalLlmUrl);
    const endpoint = `${hapusSlashAkhir(urlAman.toString())}/chat/completions`;
    const apiKey = pengaturan.api_key_enc
      ? dekripsiKunciApi(pengaturan.api_key_enc, params.encryptionKey)
      : null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const fetchFn = params.fetchFn ?? globalThis.fetch;
    const dataUrl = `data:${mimeType};base64,${params.buffer.toString('base64')}`;

    const res = await fetchFn(endpoint, {
      method: 'POST',
      headers,
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model: pengaturan.model ?? 'gpt-4o-mini',
        temperature: 0.1,
        messages: [
          {
            role: 'system',
            content:
              'Deskripsikan secara ringkas, faktual, dan berbahasa Indonesia isi gambar, tabel, atau grafik ini untuk referensi proyek.',
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Ringkas fakta penting, teks terbaca, angka tabel, atau tren grafik pada gambar ini.' },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) return hasil;

    const body = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const deskripsiMentah = body.choices?.[0]?.message?.content?.trim();
    if (!deskripsiMentah) return hasil;

    const deskripsi = pengaturan.redact_pii ? sensorPiiTeks(deskripsiMentah) : deskripsiMentah;
    await params.budgetRepo.catatPanggilan(
      workspaceId,
      body.usage?.prompt_tokens ?? 300,
      body.usage?.completion_tokens ?? 120,
    );

    const chunksBaru = hasil.chunks.map((c) =>
      c.visualSummaryStatus === 'needs_vlm'
        ? {
            ...c,
            contentText: deskripsi,
            visualSummaryStatus: 'described' as const,
            metadataJson: { ...c.metadataJson, vlm_enriched: true },
          }
        : c,
    );

    return {
      ...hasil,
      extractionStatus: 'completed',
      parserMode: 'vlm_enriched',
      chunks: chunksBaru,
    };
  } catch {
    return hasil;
  }
}
