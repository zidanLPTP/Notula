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
}
