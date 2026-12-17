import { and, asc, count, desc, eq } from 'drizzle-orm';
import type pg from 'pg';
import type {
  DetailSumberDto,
  MetaSumberDto,
  RetentionPolicy,
  SegmenDto,
  SourceStatus,
  SumberDto,
} from '@notula/shared';
import { bersihkanFisikRetensi, type BasisDataNotula } from '../../db/client.js';
import { bacaJsonKolom } from '../../db/json-kolom.js';
import { segments, sources } from '../../db/schema.js';

type BarisSource = typeof sources.$inferSelect;
type BarisSegment = typeof segments.$inferSelect;

const META_FALLBACK: MetaSumberDto = {
  detected_format: 'free_text',
  has_speakers: false,
  single_speaker_owner: false,
  participants: [],
  filtered_system_count: 0,
  line_count: 0,
  parse_ms: 0,
};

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
    meta: bacaJsonKolom<MetaSumberDto>(baris.meta, META_FALLBACK),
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
    private readonly pool: pg.Pool,
    private readonly schema: string = 'public',
  ) {}

  async daftarPerProyek(workspaceId: string, projectId: string): Promise<SumberDto[]> {
    const daftar = await this.db
      .select()
      .from(sources)
      .where(and(eq(sources.workspace_id, workspaceId), eq(sources.project_id, projectId)))
      .orderBy(desc(sources.created_at));

    if (daftar.length === 0) return [];

    const hitungan = await this.db
      .select({
        sourceId: segments.source_id,
        total: count(),
      })
      .from(segments)
      .groupBy(segments.source_id);

    const petaJumlah = new Map(hitungan.map((h) => [h.sourceId, Number(h.total)]));
    return daftar.map((baris) => petakanBarisSource(baris, petaJumlah.get(baris.id) ?? 0));
  }

  async cariDenganId(workspaceId: string, sourceId: string): Promise<SumberDto | null> {
    const [baris] = await this.db
      .select()
      .from(sources)
      .where(and(eq(sources.id, sourceId), eq(sources.workspace_id, workspaceId)))
      .limit(1);

    if (!baris) return null;
    const [jumlahRow] = await this.db
      .select({ total: count() })
      .from(segments)
      .where(eq(segments.source_id, sourceId));

    return petakanBarisSource(baris, Number(jumlahRow?.total ?? 0));
  }

  async ambilDetail(workspaceId: string, sourceId: string): Promise<DetailSumberDto | null> {
    const sumber = await this.cariDenganId(workspaceId, sourceId);
    if (!sumber) return null;

    const barisSegmen = await this.db
      .select()
      .from(segments)
      .where(eq(segments.source_id, sourceId))
      .orderBy(asc(segments.idx));
    const daftarSegmen = barisSegmen.map(petakanBarisSegmen);

    return {
      source: { ...sumber, segment_count: daftarSegmen.length },
      segments: daftarSegmen,
    };
  }

  async cariDuplikatDalamProyek(
    workspaceId: string,
    projectId: string,
    contentHash: string,
  ): Promise<{ id: string; title: string } | null> {
    const [baris] = await this.db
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
      .limit(1);

    return baris ?? null;
  }

  async simpanBaru(masukan: {
    sumber: BarisSource;
    segmenList: Array<typeof segments.$inferInsert>;
  }): Promise<DetailSumberDto> {
    await this.db.transaction(async (tx) => {
      await tx.insert(sources).values(masukan.sumber);
      if (masukan.segmenList.length > 0) {
        await tx.insert(segments).values(masukan.segmenList);
      }
    });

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

  async simpanHasilProsesUlang(masukan: {
    workspaceId: string;
    sourceId: string;
    metaObj: Record<string, unknown>;
    status: SourceStatus;
    progressStep: string;
    segmenList: Array<typeof segments.$inferInsert>;
  }): Promise<DetailSumberDto | null> {
    const baris = await this.db.transaction(async (tx) => {
      const [diperbarui] = await tx
        .update(sources)
        .set({
          meta: masukan.metaObj,
          status: masukan.status,
          progress_step: masukan.progressStep,
          error: null,
        })
        .where(and(eq(sources.id, masukan.sourceId), eq(sources.workspace_id, masukan.workspaceId)))
        .returning();

      if (!diperbarui) return null;

      await tx.delete(segments).where(eq(segments.source_id, masukan.sourceId));
      if (masukan.segmenList.length > 0) {
        await tx.insert(segments).values(masukan.segmenList);
      }
      return diperbarui;
    });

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

  async hapusTeksMentah(workspaceId: string, sourceId: string): Promise<SumberDto | null> {
    const baris = await this.db.transaction(async (tx) => {
      const [diperbarui] = await tx
        .update(sources)
        .set({
          raw_text: null,
          delete_at: null,
          progress_step: 'Teks mentah dan segmen sumber telah dihapus.',
        })
        .where(and(eq(sources.id, sourceId), eq(sources.workspace_id, workspaceId)))
        .returning();

      if (!diperbarui) return null;
      await tx.delete(segments).where(eq(segments.source_id, sourceId));
      return diperbarui;
    });

    if (!baris) return null;

    try {
      await bersihkanFisikRetensi(this.pool, this.schema);
    } catch {
      // Abaikan bila koneksi tidak mengizinkan VACUUM eksplisit; autovacuum tetap berjalan.
    }

    return petakanBarisSource(baris, 0);
  }
}
