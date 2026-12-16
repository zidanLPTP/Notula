import { and, eq, isNull } from 'drizzle-orm';
import type Database from 'better-sqlite3';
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

export function bersihkanQueryFts5Tanya(mentah: string): string | null {
  const tokenSemua = (mentah.toLowerCase().match(/[a-z0-9]{2,40}/g) ?? []).slice(0, 12);
  if (tokenSemua.length === 0) return null;

  const tokenBermakna = tokenSemua.filter((t) => !STOPWORDS_TANYA.has(t));
  const dipakai = tokenBermakna.length > 0 ? tokenBermakna : tokenSemua;
  const unik = Array.from(new Set(dipakai));
  return unik.map((k) => `"${k}"*`).join(' OR ');
}

export class TanyaRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  ambilProyekAktif(workspaceId: string, projectId: string) {
    return this.db
      .select({ id: projects.id, name: projects.name, focus_summary: projects.focus_summary })
      .from(projects)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .get();
  }

  cariSegmenRelevan(
    workspaceId: string,
    projectId: string,
    pertanyaan: string,
    batas: number,
  ): BarisSegmenCocok[] {
    const queryFts = bersihkanQueryFts5Tanya(pertanyaan);
    if (!queryFts) return [];

    try {
      return this.sqlite
        .prepare(
          `SELECT
             src.id AS source_id,
             src.title AS source_title,
             seg.id AS segment_id,
             seg.idx AS segment_idx,
             seg.speaker_label AS speaker_label,
             seg.text AS text
           FROM segments_fts
           JOIN segments seg ON seg.rowid = segments_fts.rowid
           JOIN sources src ON src.id = seg.source_id
           WHERE src.workspace_id = ?
             AND src.project_id = ?
             AND segments_fts MATCH ?
           ORDER BY bm25(segments_fts)
           LIMIT ?`,
        )
        .all(workspaceId, projectId, queryFts, batas) as BarisSegmenCocok[];
    } catch {
      return [];
    }
  }
}
