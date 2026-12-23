import { and, eq, isNull } from 'drizzle-orm';
import type pg from 'pg';
import type { BasisDataNotula } from '../../db/client.js';
import { projects } from '../../db/schema.js';

export interface BarisSegmenCocok {
  source_id: string;
  source_title: string;
  segment_id: string;
  segment_idx: number;
  speaker_label: string | null;
  text: string;
}

export interface BarisChunkDokumenTanya {
  document_id: string;
  filename: string;
  chunk_id: string;
  page_number: number | null;
  element_type: 'text' | 'table' | 'image' | 'chart' | 'equation';
  caption_or_heading: string | null;
  visual_summary_status: 'not_needed' | 'described' | 'needs_vlm';
  content_text: string;
}

const STOPWORDS_TANYA = new Set([
  'apa',
  'apakah',
  'siapa',
  'kapan',
  'dimana',
  'mana',
  'kenapa',
  'mengapa',
  'bagaimana',
  'gimana',
  'yang',
  'dan',
  'atau',
  'di',
  'ke',
  'dari',
  'ini',
  'itu',
  'untuk',
  'dengan',
  'pada',
  'ada',
  'sudah',
  'belum',
  'akan',
  'bisa',
  'nya',
  'tolong',
  'coba',
  'cari',
]);

/**
 * Membersihkan pertanyaan menjadi ekspresi tsquery PostgreSQL yang aman (prefix OR)
 * tanpa risiko syntax error pada tanda baca maupun operator.
 */
export function bersihkanQueryFts5Tanya(mentah: string): string | null {
  const tokenSemua = (mentah.toLowerCase().match(/[a-z0-9]{2,40}/g) ?? []).slice(0, 12);
  if (tokenSemua.length === 0) return null;

  const tokenBermakna = tokenSemua.filter((t) => !STOPWORDS_TANYA.has(t));
  const dipakai = tokenBermakna.length > 0 ? tokenBermakna : tokenSemua;
  const unik = Array.from(new Set(dipakai));
  return unik.map((k) => `${k}:*`).join(' | ');
}

export class TanyaRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly pool: pg.Pool,
  ) {}

  async ambilProyekAktif(workspaceId: string, projectId: string) {
    const [baris] = await this.db
      .select({ id: projects.id, name: projects.name, focus_summary: projects.focus_summary })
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

  async cariSegmenRelevan(
    workspaceId: string,
    projectId: string,
    pertanyaan: string,
    batas: number,
  ): Promise<BarisSegmenCocok[]> {
    const queryTsv = bersihkanQueryFts5Tanya(pertanyaan);
    if (!queryTsv) return [];

    try {
      const hasil = await this.pool.query<BarisSegmenCocok>(
        `SELECT
           src.id AS source_id,
           src.title AS source_title,
           seg.id AS segment_id,
           seg.idx AS segment_idx,
           seg.speaker_label AS speaker_label,
           seg.text AS text
         FROM segments seg
         JOIN sources src ON src.id = seg.source_id
         WHERE src.workspace_id = $1
           AND src.project_id = $2
           AND seg.search_tsv @@ to_tsquery('simple', $3)
         ORDER BY ts_rank_cd(seg.search_tsv, to_tsquery('simple', $3)) DESC, seg.idx ASC
         LIMIT $4`,
        [workspaceId, projectId, queryTsv, batas],
      );
      return hasil.rows;
    } catch {
      return [];
    }
  }

  async cariChunkDokumenRelevan(
    workspaceId: string,
    projectId: string,
    pertanyaan: string,
    batas: number,
  ): Promise<BarisChunkDokumenTanya[]> {
    const queryTsv = bersihkanQueryFts5Tanya(pertanyaan);
    if (!queryTsv) return [];

    try {
      const hasil = await this.pool.query<BarisChunkDokumenTanya>(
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
