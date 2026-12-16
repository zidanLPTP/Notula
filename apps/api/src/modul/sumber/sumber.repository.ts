import { and, count, desc, eq, asc } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import type {
  DetailSumberDto,
  MetaSumberDto,
  RetentionPolicy,
  SegmenDto,
  SourceStatus,
  SumberDto,
} from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { segments, sources } from '../../db/schema.js';

type BarisSource = typeof sources.$inferSelect;
type BarisSegment = typeof segments.$inferSelect;

function uraiMetaJson(rawMeta: string): MetaSumberDto {
  try {
    return JSON.parse(rawMeta) as MetaSumberDto;
  } catch {
    return {
      detected_format: 'free_text',
      has_speakers: false,
      single_speaker_owner: false,
      participants: [],
      filtered_system_count: 0,
      line_count: 0,
      parse_ms: 0,
    };
  }
}

function petakanBarisSource(baris: BarisSource, jumlahSegmen?: number): SumberDto {
  return {
    id: baris.id,
    workspace_id: baris.workspace_id,
    project_id: baris.project_id,
    type: baris.type as SumberDto['type'],
    title: baris.title,
    occurred_at: baris.occurred_at,
    content_hash: baris.content_hash,
    raw_text: baris.raw_text,
    meta: uraiMetaJson(baris.meta),
    status: baris.status as SourceStatus,
    progress_step: baris.progress_step,
    retention: baris.retention as RetentionPolicy,
    delete_at: baris.delete_at,
    created_by: baris.created_by,
    created_at: baris.created_at,
    error: baris.error,
    ...(jumlahSegmen !== undefined ? { segment_count: jumlahSegmen } : {}),
  };
}

function petakanBarisSegmen(baris: BarisSegment): SegmenDto {
  return {
    id: baris.id,
    source_id: baris.source_id,
    idx: baris.idx,
    speaker_label: baris.speaker_label,
    is_phone_label: Boolean(baris.is_phone_label),
    person_id: baris.person_id,
    ts: baris.ts,
    start_ms: baris.start_ms,
    end_ms: baris.end_ms,
    text: baris.text,
  };
}

export class SumberRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  daftarPerProyek(workspaceId: string, projectId: string): SumberDto[] {
    const daftar = this.db
      .select()
      .from(sources)
      .where(and(eq(sources.workspace_id, workspaceId), eq(sources.project_id, projectId)))
      .orderBy(desc(sources.created_at))
      .all();

    if (daftar.length === 0) return [];

    const hitungan = this.db
      .select({
        sourceId: segments.source_id,
        total: count(),
      })
      .from(segments)
      .groupBy(segments.source_id)
      .all();

    const petaJumlah = new Map(hitungan.map((h) => [h.sourceId, h.total]));
    return daftar.map((baris) => petakanBarisSource(baris, petaJumlah.get(baris.id) ?? 0));
  }

  cariDenganId(workspaceId: string, sourceId: string): SumberDto | null {
    const baris = this.db
      .select()
      .from(sources)
      .where(and(eq(sources.id, sourceId), eq(sources.workspace_id, workspaceId)))
      .get();

    if (!baris) return null;
    const jumlahRow = this.db
      .select({ total: count() })
      .from(segments)
      .where(eq(segments.source_id, sourceId))
      .get();

    return petakanBarisSource(baris, jumlahRow?.total ?? 0);
  }

  ambilDetail(workspaceId: string, sourceId: string): DetailSumberDto | null {
    const sumber = this.cariDenganId(workspaceId, sourceId);
    if (!sumber) return null;

    const daftarSegmen = this.db
      .select()
      .from(segments)
      .where(eq(segments.source_id, sourceId))
      .orderBy(asc(segments.idx))
      .all()
      .map(petakanBarisSegmen);

    return {
      source: { ...sumber, segment_count: daftarSegmen.length },
      segments: daftarSegmen,
    };
  }

  cariDuplikatDalamProyek(
    workspaceId: string,
    projectId: string,
    contentHash: string,
  ): { id: string; title: string } | null {
    const baris = this.db
      .select({ id: sources.id, title: sources.title })
      .from(sources)
      .where(
        and(
          eq(sources.workspace_id, workspaceId),
          eq(sources.project_id, projectId),
          eq(sources.content_hash, contentHash),
        ),
      )
      .orderBy(desc(sources.created_at))
      .get();

    return baris ?? null;
  }

  simpanBaru(masukan: {
    sumber: BarisSource;
    segmenList: Array<typeof segments.$inferInsert>;
  }): DetailSumberDto {
    const jalankan = this.sqlite.transaction(() => {
      this.db.insert(sources).values(masukan.sumber).run();
      if (masukan.segmenList.length > 0) {
        this.db.insert(segments).values(masukan.segmenList).run();
      }
    });

    jalankan();

    return {
      source: petakanBarisSource(masukan.sumber, masukan.segmenList.length),
      segments: masukan.segmenList.map((s) => ({
        id: s.id,
        source_id: s.source_id,
        idx: s.idx,
        speaker_label: s.speaker_label ?? null,
        is_phone_label: Boolean(s.is_phone_label),
        person_id: s.person_id ?? null,
        ts: s.ts ?? null,
        start_ms: s.start_ms ?? null,
        end_ms: s.end_ms ?? null,
        text: s.text,
      })),
    };
  }

  simpanHasilProsesUlang(masukan: {
    workspaceId: string;
    sourceId: string;
    metaJson: string;
    status: SourceStatus;
    progressStep: string;
    segmenList: Array<typeof segments.$inferInsert>;
  }): DetailSumberDto | null {
    const jalankan = this.sqlite.transaction(() => {
      const diperbarui = this.db
        .update(sources)
        .set({
          meta: masukan.metaJson,
          status: masukan.status,
          progress_step: masukan.progressStep,
          error: null,
        })
        .where(and(eq(sources.id, masukan.sourceId), eq(sources.workspace_id, masukan.workspaceId)))
        .returning()
        .get();

      if (!diperbarui) return null;

      // Kontrak proses ulang: segmen diregenerasi; pada T5 hanya item berstatus draft & usulan pending yang dihapus sementara item confirmed dipertahankan.
      this.db.delete(segments).where(eq(segments.source_id, masukan.sourceId)).run();
      if (masukan.segmenList.length > 0) {
        this.db.insert(segments).values(masukan.segmenList).run();
      }
      return diperbarui;
    });

    const baris = jalankan();
    if (!baris) return null;

    return {
      source: petakanBarisSource(baris, masukan.segmenList.length),
      segments: masukan.segmenList.map((s) => ({
        id: s.id,
        source_id: s.source_id,
        idx: s.idx,
        speaker_label: s.speaker_label ?? null,
        is_phone_label: Boolean(s.is_phone_label),
        person_id: s.person_id ?? null,
        ts: s.ts ?? null,
        start_ms: s.start_ms ?? null,
        end_ms: s.end_ms ?? null,
        text: s.text,
      })),
    };
  }

  hapusTeksMentah(workspaceId: string, sourceId: string): SumberDto | null {
    const jalankan = this.sqlite.transaction(() => {
      const diperbarui = this.db
        .update(sources)
        .set({
          raw_text: null,
          delete_at: null,
          progress_step: 'Teks mentah dan segmen sumber telah dihapus.',
        })
        .where(and(eq(sources.id, sourceId), eq(sources.workspace_id, workspaceId)))
        .returning()
        .get();

      if (!diperbarui) return null;
      this.db.delete(segments).where(eq(segments.source_id, sourceId)).run();
      return diperbarui;
    });

    const baris = jalankan();
    if (!baris) return null;
    this.sqlite.exec("INSERT INTO segments_fts(segments_fts) VALUES ('optimize');");
    return petakanBarisSource(baris, 0);
  }
}
