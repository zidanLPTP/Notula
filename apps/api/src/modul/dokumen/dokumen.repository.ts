import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import type pg from 'pg';
import type { BasisDataNotula } from '../../db/client.js';
import { documentChunks, projectDocuments, projects } from '../../db/schema.js';
import type { ChunkEkstraksi, ExtractionStatusDokumen, ParserModeDokumen } from './parser-adapter.js';

export interface BarisChunkDokumenCocok {
  document_id: string;
  filename: string;
  chunk_id: string;
  page_number: number | null;
  element_type: 'text' | 'table' | 'image' | 'chart' | 'equation';
  caption_or_heading: string | null;
  visual_summary_status: 'not_needed' | 'described' | 'needs_vlm';
  content_text: string;
}

export class DokumenRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly pool: pg.Pool,
  ) {}

  async ambilProyekAktif(workspaceId: string, projectId: string) {
    const [baris] = await this.db
      .select({ id: projects.id, name: projects.name })
      .from(projects)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .limit(1);
    return baris;
  }

  async cariDokumenDenganHash(workspaceId: string, projectId: string, contentHash: string) {
    const [baris] = await this.db
      .select()
      .from(projectDocuments)
      .where(
        and(
          eq(projectDocuments.workspace_id, workspaceId),
          eq(projectDocuments.project_id, projectId),
          eq(projectDocuments.content_hash, contentHash),
        ),
      )
      .limit(1);
    return baris;
  }

  async simpanDokumenDanChunks(params: {
    id: string;
    workspaceId: string;
    projectId: string;
    filename: string;
    mimeType: string;
    byteSize: number;
    contentHash: string;
    pageCount: number | null;
    extractionStatus: ExtractionStatusDokumen;
    parserMode: ParserModeDokumen;
    storagePath: string | null;
    errorMessage: string | null;
    chunks: Array<ChunkEkstraksi & { id: string }>;
    nowIso: string;
  }) {
    await this.db.transaction(async (tx) => {
      await tx.insert(projectDocuments).values({
        id: params.id,
        workspace_id: params.workspaceId,
        project_id: params.projectId,
        filename: params.filename,
        mime_type: params.mimeType,
        byte_size: params.byteSize,
        content_hash: params.contentHash,
        page_count: params.pageCount,
        extraction_status: params.extractionStatus,
        parser_mode: params.parserMode,
        storage_path: params.storagePath,
        error_message: params.errorMessage,
        created_at: params.nowIso,
        updated_at: params.nowIso,
      });

      if (params.chunks.length > 0) {
        await tx.insert(documentChunks).values(
          params.chunks.map((c) => ({
            id: c.id,
            document_id: params.id,
            workspace_id: params.workspaceId,
            project_id: params.projectId,
            page_number: c.pageNumber,
            chunk_index: c.chunkIndex,
            element_type: c.elementType,
            caption_or_heading: c.captionOrHeading,
            content_text: c.contentText,
            visual_summary_status: c.visualSummaryStatus,
            metadata_json: c.metadataJson,
            created_at: params.nowIso,
          })),
        );
      }
    });
  }

  async perbaruiHasilEkstraksi(params: {
    id: string;
    workspaceId: string;
    projectId: string;
    pageCount: number | null;
    extractionStatus: ExtractionStatusDokumen;
    parserMode: ParserModeDokumen;
    errorMessage: string | null;
    chunks: Array<ChunkEkstraksi & { id: string }>;
    nowIso: string;
  }) {
    await this.db.transaction(async (tx) => {
      await tx.delete(documentChunks).where(eq(documentChunks.document_id, params.id));

      await tx
        .update(projectDocuments)
        .set({
          page_count: params.pageCount,
          extraction_status: params.extractionStatus,
          parser_mode: params.parserMode,
          error_message: params.errorMessage,
          updated_at: params.nowIso,
        })
        .where(
          and(
            eq(projectDocuments.id, params.id),
            eq(projectDocuments.workspace_id, params.workspaceId),
            eq(projectDocuments.project_id, params.projectId),
          ),
        );

      if (params.chunks.length > 0) {
        await tx.insert(documentChunks).values(
          params.chunks.map((c) => ({
            id: c.id,
            document_id: params.id,
            workspace_id: params.workspaceId,
            project_id: params.projectId,
            page_number: c.pageNumber,
            chunk_index: c.chunkIndex,
            element_type: c.elementType,
            caption_or_heading: c.captionOrHeading,
            content_text: c.contentText,
            visual_summary_status: c.visualSummaryStatus,
            metadata_json: c.metadataJson,
            created_at: params.nowIso,
          })),
        );
      }
    });
  }

  async daftarDokumen(workspaceId: string, projectId: string) {
    const rows = await this.db
      .select({
        id: projectDocuments.id,
        workspace_id: projectDocuments.workspace_id,
        project_id: projectDocuments.project_id,
        filename: projectDocuments.filename,
        mime_type: projectDocuments.mime_type,
        byte_size: projectDocuments.byte_size,
        content_hash: projectDocuments.content_hash,
        page_count: projectDocuments.page_count,
        extraction_status: projectDocuments.extraction_status,
        parser_mode: projectDocuments.parser_mode,
        error_message: projectDocuments.error_message,
        created_at: projectDocuments.created_at,
        updated_at: projectDocuments.updated_at,
        chunk_count: sql<number>`(SELECT count(*)::int FROM document_chunks dc WHERE dc.document_id = ${projectDocuments.id})`,
        needs_vlm_count: sql<number>`(SELECT count(*)::int FROM document_chunks dc WHERE dc.document_id = ${projectDocuments.id} AND dc.visual_summary_status = 'needs_vlm')`,
      })
      .from(projectDocuments)
      .where(
        and(
          eq(projectDocuments.workspace_id, workspaceId),
          eq(projectDocuments.project_id, projectId),
        ),
      )
      .orderBy(desc(projectDocuments.created_at));
    return rows;
  }

  async ambilDokumen(workspaceId: string, projectId: string, docId: string) {
    const [baris] = await this.db
      .select()
      .from(projectDocuments)
      .where(
        and(
          eq(projectDocuments.id, docId),
          eq(projectDocuments.workspace_id, workspaceId),
          eq(projectDocuments.project_id, projectId),
        ),
      )
      .limit(1);
    return baris;
  }

  async ambilChunksDokumen(documentId: string) {
    return this.db
      .select()
      .from(documentChunks)
      .where(eq(documentChunks.document_id, documentId))
      .orderBy(asc(documentChunks.chunk_index));
  }

  async hapusDokumen(workspaceId: string, projectId: string, docId: string) {
    const [baris] = await this.db
      .delete(projectDocuments)
      .where(
        and(
          eq(projectDocuments.id, docId),
          eq(projectDocuments.workspace_id, workspaceId),
          eq(projectDocuments.project_id, projectId),
        ),
      )
      .returning({ storagePath: projectDocuments.storage_path });
    return baris ?? null;
  }

  async cariChunkRelevan(
    workspaceId: string,
    projectId: string,
    queryTsv: string,
    batas: number,
  ): Promise<BarisChunkDokumenCocok[]> {
    try {
      const hasil = await this.pool.query<BarisChunkDokumenCocok>(
        `SELECT
           doc.id AS document_id,
           doc.filename AS filename,
           dc.id AS chunk_id,
           dc.page_number AS page_number,
           dc.element_type AS element_type,
           dc.caption_or_heading AS caption_or_heading,
           dc.visual_summary_status AS visual_summary_status,
           dc.content_text AS content_text
         FROM document_chunks dc
         JOIN project_documents doc ON doc.id = dc.document_id
         WHERE dc.workspace_id = $1
           AND dc.project_id = $2
           AND dc.search_tsv @@ to_tsquery('simple', $3)
         ORDER BY ts_rank_cd(dc.search_tsv, to_tsquery('simple', $3)) DESC, dc.chunk_index ASC
         LIMIT $4`,
        [workspaceId, projectId, queryTsv, batas],
      );
      return hasil.rows;
    } catch {
      return [];
    }
  }
}
