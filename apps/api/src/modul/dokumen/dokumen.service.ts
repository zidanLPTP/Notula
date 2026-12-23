import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { MasukanUnggahDokumen } from '@notula/shared';
import type { KonfigurasiEnv } from '../../config/env.js';
import { GalatAplikasi } from '../../infra/error.js';
import { buatIdUnik } from '../../infra/token.js';
import type { FetchLlmFn } from '../../llm/adapter.js';
import type { BudgetLlmRepository } from '../../llm/budget.js';
import type { PengaturanRepository } from '../pengaturan/pengaturan.repository.js';
import type { DokumenRepository } from './dokumen.repository.js';
import {
  LocalDocumentParserAdapter,
  perkayaChunkGambarDenganVlm,
  RagSidecarAdapter,
  type HasilParseDokumen,
} from './parser-adapter.js';
import {
  decodeBase64Berkas,
  deteksiMagicBytes,
  pastikanJalurAman,
  sanitasiNamaBerkas,
  type MimeDokumenDiizinkan,
} from './validasi-file.js';

export class DokumenService {
  private readonly localParser = new LocalDocumentParserAdapter();
  private readonly storageDir: string;
  private readonly maxBytes: number;

  constructor(
    private readonly repo: DokumenRepository,
    private readonly pengaturanRepo: PengaturanRepository,
    private readonly budgetRepo: BudgetLlmRepository,
    private readonly env: KonfigurasiEnv,
    private readonly fetchFn: FetchLlmFn = globalThis.fetch,
  ) {
    this.storageDir = path.resolve(env.DOCUMENTS_STORAGE_DIR || './data/documents');
    this.maxBytes = env.UPLOAD_MAX_DOC_MB * 1024 * 1024;
  }

  private async jalankanParser(params: {
    buffer: Buffer;
    filename: string;
    mimeType: MimeDokumenDiizinkan;
    workspaceId: string;
  }): Promise<HasilParseDokumen> {
    const ragUrl = this.env.RAG_SERVICE_URL?.trim();
    if (ragUrl) {
      try {
        const sidecar = new RagSidecarAdapter(ragUrl, this.env.ALLOW_LOCAL_LLM_URL, this.fetchFn);
        return await sidecar.parse({
          buffer: params.buffer,
          filename: params.filename,
          mimeType: params.mimeType,
          maxPdfPages: this.env.UPLOAD_MAX_PDF_PAGES,
        });
      } catch {
        // Fallback aman ke parser lokal bila sidecar tidak aktif atau gagal.
      }
    }

    const hasilLokal = await this.localParser.parse({
      buffer: params.buffer,
      filename: params.filename,
      mimeType: params.mimeType,
      maxPdfPages: this.env.UPLOAD_MAX_PDF_PAGES,
    });

    return perkayaChunkGambarDenganVlm({
      hasil: hasilLokal,
      buffer: params.buffer,
      mimeType: params.mimeType,
      workspaceId: params.workspaceId,
      pengaturanRepo: this.pengaturanRepo,
      budgetRepo: this.budgetRepo,
      encryptionKey: this.env.ENCRYPTION_KEY,
      allowLocalLlmUrl: this.env.ALLOW_LOCAL_LLM_URL,
      fetchFn: this.fetchFn,
    });
  }

  private async simpanBerkasFisik(docId: string, filename: string, buffer: Buffer): Promise<string> {
    await fs.mkdir(this.storageDir, { recursive: true });
    const relativeName = `${docId}-${sanitasiNamaBerkas(filename)}`;
    const targetPath = pastikanJalurAman(this.storageDir, relativeName);
    await fs.writeFile(targetPath, buffer);
    return relativeName;
  }

  private async hapusBerkasFisik(storagePath: string | null): Promise<void> {
    if (!storagePath) return;
    try {
      const targetPath = pastikanJalurAman(this.storageDir, storagePath);
      await fs.unlink(targetPath);
    } catch {
      // Abaikan bila berkas sudah tidak ada di disk.
    }
  }

  async unggahDokumen(
    workspaceId: string,
    projectId: string,
    masukan: MasukanUnggahDokumen,
  ) {
    const proyek = await this.repo.ambilProyekAktif(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }

    const filename = sanitasiNamaBerkas(masukan.filename);
    const buffer = decodeBase64Berkas(masukan.data_base64, this.maxBytes);
    if (!deteksiMagicBytes(buffer, masukan.mime_type)) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Isi berkas tidak sesuai dengan format dokumen yang dipilih.',
      );
    }

    const contentHash = crypto.createHash('sha256').update(buffer).digest('hex');
    const duplikat = await this.repo.cariDokumenDenganHash(workspaceId, projectId, contentHash);
    if (duplikat) {
      throw new GalatAplikasi(
        409,
        'DUPLIKAT',
        `Dokumen yang sama sudah pernah diunggah (${duplikat.filename}).`,
      );
    }

    const docId = buatIdUnik();
    const hasil = await this.jalankanParser({
      buffer,
      filename,
      mimeType: masukan.mime_type,
      workspaceId,
    });

    const storagePath = masukan.keep_raw_file
      ? await this.simpanBerkasFisik(docId, filename, buffer)
      : null;

    const nowIso = new Date().toISOString();
    const chunksWithId = hasil.chunks.map((c) => ({ ...c, id: buatIdUnik() }));

    await this.repo.simpanDokumenDanChunks({
      id: docId,
      workspaceId,
      projectId,
      filename,
      mimeType: masukan.mime_type,
      byteSize: buffer.length,
      contentHash,
      pageCount: hasil.pageCount,
      extractionStatus: hasil.extractionStatus,
      parserMode: hasil.parserMode,
      storagePath,
      errorMessage: hasil.errorMessage ?? null,
      chunks: chunksWithId,
      nowIso,
    });

    return this.detailDokumen(workspaceId, projectId, docId);
  }

  async daftarDokumen(workspaceId: string, projectId: string) {
    const proyek = await this.repo.ambilProyekAktif(workspaceId, projectId);
    if (!proyek) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Proyek tidak ditemukan.');
    }
    return this.repo.daftarDokumen(workspaceId, projectId);
  }

  async detailDokumen(workspaceId: string, projectId: string, docId: string) {
    const doc = await this.repo.ambilDokumen(workspaceId, projectId, docId);
    if (!doc) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Dokumen tidak ditemukan.');
    }
    const chunks = await this.repo.ambilChunksDokumen(doc.id);
    const needsVlmCount = chunks.filter((c) => c.visual_summary_status === 'needs_vlm').length;
    return {
      document: {
        id: doc.id,
        workspace_id: doc.workspace_id,
        project_id: doc.project_id,
        filename: doc.filename,
        mime_type: doc.mime_type,
        byte_size: doc.byte_size,
        content_hash: doc.content_hash,
        page_count: doc.page_count,
        extraction_status: doc.extraction_status,
        parser_mode: doc.parser_mode,
        error_message: doc.error_message,
        chunk_count: chunks.length,
        needs_vlm_count: needsVlmCount,
        created_at: doc.created_at,
        updated_at: doc.updated_at,
      },
      chunks,
    };
  }

  async prosesUlangDokumen(workspaceId: string, projectId: string, docId: string) {
    const doc = await this.repo.ambilDokumen(workspaceId, projectId, docId);
    if (!doc) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Dokumen tidak ditemukan.');
    }
    if (!doc.storage_path) {
      throw new GalatAplikasi(
        400,
        'VALIDASI_GAGAL',
        'Berkas mentah sudah tidak disimpan sehingga tidak dapat diproses ulang.',
      );
    }

    const targetPath = pastikanJalurAman(this.storageDir, doc.storage_path);
    const buffer = await fs.readFile(targetPath);
    const hasil = await this.jalankanParser({
      buffer,
      filename: doc.filename,
      mimeType: doc.mime_type as MimeDokumenDiizinkan,
      workspaceId,
    });

    const nowIso = new Date().toISOString();
    const chunksWithId = hasil.chunks.map((c) => ({ ...c, id: buatIdUnik() }));

    await this.repo.perbaruiHasilEkstraksi({
      id: doc.id,
      workspaceId,
      projectId,
      pageCount: hasil.pageCount,
      extractionStatus: hasil.extractionStatus,
      parserMode: hasil.parserMode,
      errorMessage: hasil.errorMessage ?? null,
      chunks: chunksWithId,
      nowIso,
    });

    return this.detailDokumen(workspaceId, projectId, doc.id);
  }

  async hapusDokumen(workspaceId: string, projectId: string, docId: string) {
    const terhapus = await this.repo.hapusDokumen(workspaceId, projectId, docId);
    if (!terhapus) {
      throw new GalatAplikasi(404, 'TIDAK_DITEMUKAN', 'Dokumen tidak ditemukan.');
    }
    await this.hapusBerkasFisik(terhapus.storagePath);
  }
}
