import crypto from 'node:crypto';
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import {
  formatNomorTampil,
  type DetailItemDto,
  type EventItemDto,
  type FilterItemQuery,
  type ItemDto,
  type ItemEventType,
  type ItemKind,
  type KutipanBuktiDto,
  type MasukanAksiMassalItem,
  type MasukanBuatItemManual,
  type MasukanSuntingItem,
  type OverridesGabungDto,
  type ProposalItemDto,
  type ReviewState,
  type WorkState,
} from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import {
  itemEvents,
  itemMentions,
  itemProposals,
  items,
  labelSamples,
  people,
  segments,
  sources,
  workspaces,
} from '../../db/schema.js';
import { GalatAplikasi } from '../../infra/error.js';
import { LABEL_STATUS_KERJA, formatTenggatSnapshot } from './snapshot-event.js';

type BarisItem = typeof items.$inferSelect;

function bersihkanQueryFts5(mentah: string): string | null {
  const kata = mentah
    .trim()
    .split(/\s+/)
    .map((k) => k.replace(/["'*():^]/g, '').trim())
    .filter((k) => k.length > 0);
  if (kata.length === 0) return null;
  return kata.map((k) => `"${k}"*`).join(' ');
}

function petakanBarisItem(
  baris: BarisItem,
  petaNamaOrang: Map<string, string>,
  mentions?: KutipanBuktiDto[],
): ItemDto {
  return {
    id: baris.id,
    workspace_id: baris.workspace_id,
    project_id: baris.project_id,
    display_number: baris.display_number,
    display_code: formatNomorTampil(baris.display_number),
    kind: baris.kind as ItemKind,
    title: baris.title,
    description: baris.description,
    assignee_person_id: baris.assignee_person_id,
    assignee_name: baris.assignee_person_id
      ? (petaNamaOrang.get(baris.assignee_person_id) ?? baris.candidate_assignee_name ?? null)
      : baris.candidate_assignee_name,
    assignee_reason: baris.assignee_reason,
    candidate_assignee_name: baris.candidate_assignee_name,
    due_at: baris.due_at,
    due_raw: baris.due_raw,
    due_approx: Boolean(baris.due_approx),
    review_state: baris.review_state as ReviewState,
    work_state: baris.work_state as WorkState,
    confidence: baris.confidence,
    needs_check: Boolean(baris.needs_check),
    possibly_answered: Boolean(baris.possibly_answered),
    extractor_tier: baris.extractor_tier as ItemDto['extractor_tier'],
    canonical_id: baris.canonical_id,
    created_at: baris.created_at,
    updated_at: baris.updated_at,
    ...(mentions ? { mentions } : {}),
  };
}

export class ItemRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  private muatPetaOrang(workspaceId: string): Map<string, string> {
    const daftar = this.db
      .select({ id: people.id, display_name: people.display_name })
      .from(people)
      .where(eq(people.workspace_id, workspaceId))
      .all();
    return new Map(daftar.map((p) => [p.id, p.display_name]));
  }

  private pastikanOrangAda(workspaceId: string, nama: string): string | null {
    const bersih = nama.trim();
    if (bersih.length < 2) return null;
    const targetLower = bersih.toLowerCase();

    const semua = this.db.select().from(people).where(eq(people.workspace_id, workspaceId)).all();

    for (const org of semua) {
      if (org.display_name.toLowerCase() === targetLower) {
        return org.id;
      }
      try {
        const aliases = JSON.parse(org.aliases) as string[];
        if (aliases.some((a) => a.toLowerCase() === targetLower)) {
          return org.id;
        }
      } catch {
        // Abaikan JSON rusak.
      }
    }

    const idBaru = crypto.randomUUID();
    this.db
      .insert(people)
      .values({
        id: idBaru,
        workspace_id: workspaceId,
        display_name: bersih,
        aliases: '[]',
        user_id: null,
      })
      .run();
    return idBaru;
  }

  private ambilMentionsUntukItem(itemIds: string[]): Map<string, KutipanBuktiDto[]> {
    const peta = new Map<string, KutipanBuktiDto[]>();
    if (itemIds.length === 0) return peta;

    // Agregasi bukti juga menyertakan anak yang digabung ke item kanonik.
    const anak = this.db
      .select({ id: items.id, canonical_id: items.canonical_id })
      .from(items)
      .where(inArray(items.canonical_id, itemIds))
      .all();

    const anakKeInduk = new Map(anak.map((a) => [a.id, a.canonical_id!]));
    const semuaIdTerkait = Array.from(new Set([...itemIds, ...anak.map((a) => a.id)]));

    const rows = this.db
      .select({
        id: itemMentions.id,
        item_id: itemMentions.item_id,
        source_id: itemMentions.source_id,
        source_title: sources.title,
        segment_id: itemMentions.segment_id,
        segment_idx: itemMentions.segment_idx,
        start_offset: itemMentions.start_offset,
        end_offset: itemMentions.end_offset,
        quote: itemMentions.quote,
        created_at: itemMentions.created_at,
      })
      .from(itemMentions)
      .leftJoin(sources, eq(itemMentions.source_id, sources.id))
      .where(inArray(itemMentions.item_id, semuaIdTerkait))
      .orderBy(asc(itemMentions.created_at))
      .all();

    for (const r of rows) {
      const pemilikId = anakKeInduk.get(r.item_id) ?? r.item_id;
      if (!itemIds.includes(pemilikId)) continue;
      const list = peta.get(pemilikId) ?? [];
      list.push({
        id: r.id,
        item_id: r.item_id,
        source_id: r.source_id,
        source_title: r.source_title ?? null,
        segment_id: r.segment_id,
        segment_idx: r.segment_idx,
        start_offset: r.start_offset,
        end_offset: r.end_offset,
        quote: r.quote,
        created_at: r.created_at,
      });
      peta.set(pemilikId, list);
    }

    return peta;
  }

  daftarItem(workspaceId: string, filter: FilterItemQuery): ItemDto[] {
    const kondisi = [eq(items.workspace_id, workspaceId), isNull(items.canonical_id)];

    if (filter.project_id) kondisi.push(eq(items.project_id, filter.project_id));
    if (filter.review_state) kondisi.push(eq(items.review_state, filter.review_state));
    if (filter.work_state) kondisi.push(eq(items.work_state, filter.work_state));
    if (filter.kind) kondisi.push(eq(items.kind, filter.kind));
    if (filter.due_before) kondisi.push(lte(items.due_at, filter.due_before));

    if (filter.assignee === 'unassigned') {
      kondisi.push(isNull(items.assignee_person_id));
    } else if (filter.assignee) {
      kondisi.push(eq(items.assignee_person_id, filter.assignee));
    }

    if (filter.source_id) {
      kondisi.push(
        sql`EXISTS (SELECT 1 FROM item_mentions m WHERE m.item_id = ${items.id} AND m.source_id = ${filter.source_id})`,
      );
    }

    if (filter.q) {
      const ftsQuery = bersihkanQueryFts5(filter.q);
      if (ftsQuery) {
        const matchedRows = this.sqlite
          .prepare('SELECT rowid FROM items_fts WHERE items_fts MATCH ?')
          .all(ftsQuery) as Array<{ rowid: number }>;
        if (matchedRows.length === 0) return [];
        const rowids = matchedRows.map((r) => r.rowid);
        kondisi.push(
          sql`rowid IN (${sql.join(
            rowids.map((id) => sql`${id}`),
            sql`, `,
          )})`,
        );
      }
    }

    const daftar = this.db
      .select()
      .from(items)
      .where(and(...kondisi))
      .orderBy(desc(items.created_at), asc(items.display_number))
      .all();

    if (daftar.length === 0) return [];
    const petaOrang = this.muatPetaOrang(workspaceId);
    const petaMentions = this.ambilMentionsUntukItem(daftar.map((d) => d.id));

    return daftar.map((d) => petakanBarisItem(d, petaOrang, petaMentions.get(d.id) ?? []));
  }

  ambilDetail(workspaceId: string, itemId: string): DetailItemDto | null {
    const baris = this.db
      .select()
      .from(items)
      .where(and(eq(items.id, itemId), eq(items.workspace_id, workspaceId)))
      .get();

    if (!baris) return null;

    const petaOrang = this.muatPetaOrang(workspaceId);
    const petaMentions = this.ambilMentionsUntukItem([baris.id]);
    const mentions = petaMentions.get(baris.id) ?? [];

    const eventsRaw = this.db
      .select()
      .from(itemEvents)
      .where(eq(itemEvents.item_id, baris.id))
      .orderBy(desc(itemEvents.created_at))
      .all();

    const events: EventItemDto[] = eventsRaw.map((e) => ({
      id: e.id,
      item_id: e.item_id,
      type: e.type as ItemEventType,
      actor_label: e.actor_label,
      payload: (() => {
        try {
          return JSON.parse(e.payload) as Record<string, unknown>;
        } catch {
          return {};
        }
      })(),
      created_at: e.created_at,
    }));

    const proposalsRaw = this.db
      .select()
      .from(itemProposals)
      .where(
        and(
          eq(itemProposals.workspace_id, workspaceId),
          or(eq(itemProposals.target_item_id, baris.id), eq(itemProposals.draft_item_id, baris.id)),
        ),
      )
      .orderBy(desc(itemProposals.created_at))
      .all();

    const proposals: ProposalItemDto[] = proposalsRaw.map((p) => ({
      id: p.id,
      workspace_id: p.workspace_id,
      project_id: p.project_id,
      source_id: p.source_id,
      draft_item_id: p.draft_item_id,
      target_item_id: p.target_item_id,
      proposal_type: p.proposal_type as ProposalItemDto['proposal_type'],
      proposed_payload: (() => {
        try {
          return JSON.parse(p.proposed_payload) as Record<string, unknown>;
        } catch {
          return {};
        }
      })(),
      score: p.score,
      status: p.status as ProposalItemDto['status'],
      created_at: p.created_at,
      resolved_at: p.resolved_at,
    }));

    const anakGabungan = this.db
      .select({
        id: items.id,
        display_number: items.display_number,
        title: items.title,
      })
      .from(items)
      .where(and(eq(items.workspace_id, workspaceId), eq(items.canonical_id, baris.id)))
      .all();

    return {
      item: petakanBarisItem(baris, petaOrang, mentions),
      mentions,
      events,
      proposals,
      merged_children: anakGabungan.map((a) => ({
        id: a.id,
        display_number: a.display_number,
        display_code: formatNomorTampil(a.display_number),
        title: a.title,
      })),
    };
  }

  buatManual(params: {
    workspaceId: string;
    actorLabel: string;
    masukan: MasukanBuatItemManual;
  }): DetailItemDto {
    const { workspaceId, actorLabel, masukan } = params;
    const itemId = crypto.randomUUID();
    const sekarang = new Date().toISOString();

    this.sqlite.transaction(() => {
      // Validasi anti-IDOR: source_id dan segment_id wajib milik workspace & project item ini.
      let segIdxCocok: number | null = null;
      if (masukan.source_id) {
        const sumberValid = this.db
          .select({ id: sources.id })
          .from(sources)
          .where(
            and(
              eq(sources.id, masukan.source_id),
              eq(sources.workspace_id, workspaceId),
              eq(sources.project_id, masukan.project_id),
            ),
          )
          .get();
        if (!sumberValid) {
          throw new GalatAplikasi(
            404,
            'TIDAK_DITEMUKAN',
            'Sumber kutipan tidak ditemukan pada proyek ini.',
          );
        }
        if (masukan.segment_id) {
          const segValid = this.db
            .select({ id: segments.id, idx: segments.idx })
            .from(segments)
            .where(and(eq(segments.id, masukan.segment_id), eq(segments.source_id, masukan.source_id)))
            .get();
          if (!segValid) {
            throw new GalatAplikasi(
              400,
              'VALIDASI_GAGAL',
              'Segmen kutipan tidak cocok dengan sumber yang dipilih.',
            );
          }
          segIdxCocok = segValid.idx;
        }
      }

      let assigneeId = masukan.assignee_person_id ?? null;
      if (assigneeId) {
        const orangValid = this.db
          .select({ id: people.id })
          .from(people)
          .where(and(eq(people.id, assigneeId), eq(people.workspace_id, workspaceId)))
          .get();
        if (!orangValid) {
          throw new GalatAplikasi(400, 'VALIDASI_GAGAL', 'Penanggung jawab tidak ditemukan.');
        }
      } else if (masukan.assignee_name) {
        assigneeId = this.pastikanOrangAda(workspaceId, masukan.assignee_name);
      }

      const ws = this.db
        .select({ next_item_number: workspaces.next_item_number })
        .from(workspaces)
        .where(eq(workspaces.id, workspaceId))
        .get();
      const nomorTampil = ws?.next_item_number ?? 1;
      this.db
        .update(workspaces)
        .set({ next_item_number: nomorTampil + 1 })
        .where(eq(workspaces.id, workspaceId))
        .run();

      this.db
        .insert(items)
        .values({
          id: itemId,
          workspace_id: workspaceId,
          project_id: masukan.project_id,
          display_number: nomorTampil,
          kind: masukan.kind,
          title: masukan.title,
          description: masukan.description ?? '',
          assignee_person_id: assigneeId,
          assignee_reason: assigneeId ? 'manual' : null,
          candidate_assignee_name: null,
          due_at: masukan.due_at ?? null,
          due_raw: masukan.due_raw ?? null,
          due_approx: false,
          review_state: masukan.review_state ?? 'confirmed',
          work_state: masukan.work_state ?? 'todo',
          confidence: 1,
          needs_check: false,
          possibly_answered: false,
          extractor_tier: 'rules',
          canonical_id: null,
          created_at: sekarang,
          updated_at: sekarang,
        })
        .run();

      if (masukan.source_id && (masukan.quote || masukan.title)) {
        this.db
          .insert(itemMentions)
          .values({
            id: crypto.randomUUID(),
            item_id: itemId,
            source_id: masukan.source_id,
            segment_id: masukan.segment_id ?? null,
            segment_idx: segIdxCocok,
            start_offset: null,
            end_offset: null,
            quote: (masukan.quote ?? masukan.title).slice(0, 200),
            created_at: sekarang,
          })
          .run();
      }

      const namaPj = assigneeId
        ? (this.db
            .select({ display_name: people.display_name })
            .from(people)
            .where(eq(people.id, assigneeId))
            .get()?.display_name ?? null)
        : null;

      this.db
        .insert(itemEvents)
        .values({
          id: crypto.randomUUID(),
          item_id: itemId,
          type: 'created',
          actor_label: actorLabel,
          payload: JSON.stringify({
            manual: true,
            from_source: Boolean(masukan.source_id),
            assignee_name: namaPj,
            due_display: formatTenggatSnapshot(masukan.due_at ?? null),
          }),
          created_at: sekarang,
        })
        .run();

      this.db
        .insert(labelSamples)
        .values({
          id: crypto.randomUUID(),
          workspace_id: workspaceId,
          text: masukan.quote ?? masukan.title,
          label: masukan.kind,
          origin: 'manual',
          created_at: sekarang,
        })
        .run();
    })();

    return this.ambilDetail(workspaceId, itemId)!;
  }

  suntingItem(params: {
    workspaceId: string;
    actorLabel: string;
    itemId: string;
    masukan: MasukanSuntingItem;
  }): DetailItemDto | null {
    const { workspaceId, actorLabel, itemId, masukan } = params;

    const sukses = this.sqlite.transaction((): boolean => {
      const lama = this.db
        .select()
        .from(items)
        .where(and(eq(items.id, itemId), eq(items.workspace_id, workspaceId)))
        .get();

      if (!lama) return false;

      let assigneePersonId =
        masukan.assignee_person_id !== undefined
          ? masukan.assignee_person_id
          : lama.assignee_person_id;
      let candidateName = lama.candidate_assignee_name;

      if (masukan.assignee_name !== undefined) {
        if (masukan.assignee_name === null || masukan.assignee_name.trim() === '') {
          assigneePersonId = null;
          candidateName = null;
        } else {
          assigneePersonId = this.pastikanOrangAda(workspaceId, masukan.assignee_name);
          candidateName = null;
        }
      } else if (
        masukan.review_state === 'confirmed' &&
        !assigneePersonId &&
        lama.candidate_assignee_name
      ) {
        // Auto-simpan nama kandidat PJ ke `people` saat draf diterima.
        assigneePersonId = this.pastikanOrangAda(workspaceId, lama.candidate_assignee_name);
        candidateName = null;
      }

      const sekarang = new Date().toISOString();
      const reviewBaru = masukan.review_state ?? lama.review_state;
      const workBaru = masukan.work_state ?? lama.work_state;
      const kindBaru = masukan.kind ?? lama.kind;
      const titleBaru = masukan.title ?? lama.title;
      const descBaru = masukan.description ?? lama.description;
      const dueAtBaru = masukan.due_at !== undefined ? masukan.due_at : lama.due_at;
      const dueRawBaru = masukan.due_raw !== undefined ? masukan.due_raw : lama.due_raw;
      const dueApproxBaru =
        masukan.due_approx !== undefined ? masukan.due_approx : Boolean(lama.due_approx);
      const possiblyAnsweredBaru =
        masukan.possibly_answered !== undefined
          ? masukan.possibly_answered
          : Boolean(lama.possibly_answered);

      this.db
        .update(items)
        .set({
          kind: kindBaru,
          title: titleBaru,
          description: descBaru,
          assignee_person_id: assigneePersonId,
          candidate_assignee_name: candidateName,
          due_at: dueAtBaru,
          due_raw: dueRawBaru,
          due_approx: dueApproxBaru,
          review_state: reviewBaru,
          work_state: workBaru,
          possibly_answered: possiblyAnsweredBaru,
          needs_check: reviewBaru === 'confirmed' ? false : Boolean(lama.needs_check),
          updated_at: sekarang,
        })
        .where(eq(items.id, itemId))
        .run();

      const eventType: ItemEventType =
        workBaru !== lama.work_state || reviewBaru !== lama.review_state
          ? 'status_changed'
          : dueAtBaru !== lama.due_at
            ? 'due_changed'
            : 'edited';

      const namaPjBaru = assigneePersonId
        ? (this.db
            .select({ display_name: people.display_name })
            .from(people)
            .where(eq(people.id, assigneePersonId))
            .get()?.display_name ?? null)
        : null;

      this.db
        .insert(itemEvents)
        .values({
          id: crypto.randomUUID(),
          item_id: itemId,
          type: eventType,
          actor_label: actorLabel,
          payload: JSON.stringify({
            from_work: lama.work_state,
            to_work: workBaru,
            from_label: LABEL_STATUS_KERJA[lama.work_state as WorkState] ?? lama.work_state,
            to_label: LABEL_STATUS_KERJA[workBaru as WorkState] ?? workBaru,
            from_review: lama.review_state,
            to_review: reviewBaru,
            assignee_name: namaPjBaru,
            due_display: formatTenggatSnapshot(dueAtBaru),
          }),
          created_at: sekarang,
        })
        .run();

      // Simpan koreksi review ke `label_samples` untuk pelatihan ulang klasifier.
      if (reviewBaru !== lama.review_state || kindBaru !== lama.kind || titleBaru !== lama.title) {
        const buktiUtama = this.db
          .select({ quote: itemMentions.quote })
          .from(itemMentions)
          .where(eq(itemMentions.item_id, itemId))
          .limit(1)
          .get();

        const labelSampel = reviewBaru === 'rejected' ? 'other' : kindBaru;
        this.db
          .insert(labelSamples)
          .values({
            id: crypto.randomUUID(),
            workspace_id: workspaceId,
            text: buktiUtama?.quote ?? titleBaru,
            label: labelSampel,
            origin: 'review_correction',
            created_at: sekarang,
          })
          .run();
      }

      return true;
    })();

    if (!sukses) return null;
    return this.ambilDetail(workspaceId, itemId);
  }

  aksiMassal(workspaceId: string, actorLabel: string, masukan: MasukanAksiMassalItem): ItemDto[] {
    const sekarang = new Date().toISOString();
    const ambang = masukan.min_confidence ?? 0.75;

    const updatedIds = this.sqlite.transaction((): string[] => {
      let targetRows: BarisItem[] = [];

      if (masukan.action === 'accept_confident') {
        const kondisi = [
          eq(items.workspace_id, workspaceId),
          eq(items.project_id, masukan.project_id),
          eq(items.review_state, 'draft'),
          gte(items.confidence, ambang),
        ];
        if (masukan.source_id) {
          kondisi.push(
            sql`EXISTS (SELECT 1 FROM item_mentions m WHERE m.item_id = ${items.id} AND m.source_id = ${masukan.source_id})`,
          );
        }
        targetRows = this.db
          .select()
          .from(items)
          .where(and(...kondisi))
          .all();
      } else if (masukan.item_ids && masukan.item_ids.length > 0) {
        targetRows = this.db
          .select()
          .from(items)
          .where(
            and(
              eq(items.workspace_id, workspaceId),
              eq(items.project_id, masukan.project_id),
              inArray(items.id, masukan.item_ids),
            ),
          )
          .all();
      }

      const reviewTujuan: ReviewState =
        masukan.action === 'reject_selected' ? 'rejected' : 'confirmed';

      for (const row of targetRows) {
        let assigneeId = row.assignee_person_id;
        let candidateName = row.candidate_assignee_name;
        if (reviewTujuan === 'confirmed' && !assigneeId && row.candidate_assignee_name) {
          assigneeId = this.pastikanOrangAda(workspaceId, row.candidate_assignee_name);
          candidateName = null;
        }

        this.db
          .update(items)
          .set({
            review_state: reviewTujuan,
            assignee_person_id: assigneeId,
            candidate_assignee_name: candidateName,
            needs_check: reviewTujuan === 'confirmed' ? false : Boolean(row.needs_check),
            updated_at: sekarang,
          })
          .where(eq(items.id, row.id))
          .run();

        this.db
          .insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: row.id,
            type: 'status_changed',
            actor_label: actorLabel,
            payload: JSON.stringify({
              bulk: true,
              from_review: row.review_state,
              to_review: reviewTujuan,
            }),
            created_at: sekarang,
          })
          .run();

        const bukti = this.db
          .select({ quote: itemMentions.quote })
          .from(itemMentions)
          .where(eq(itemMentions.item_id, row.id))
          .limit(1)
          .get();

        this.db
          .insert(labelSamples)
          .values({
            id: crypto.randomUUID(),
            workspace_id: workspaceId,
            text: bukti?.quote ?? row.title,
            label: reviewTujuan === 'rejected' ? 'other' : row.kind,
            origin: 'review_correction',
            created_at: sekarang,
          })
          .run();
      }

      return targetRows.map((r) => r.id);
    })();

    if (updatedIds.length === 0) return [];
    const petaOrang = this.muatPetaOrang(workspaceId);
    const petaMentions = this.ambilMentionsUntukItem(updatedIds);
    return this.db
      .select()
      .from(items)
      .where(inArray(items.id, updatedIds))
      .all()
      .map((r) => petakanBarisItem(r, petaOrang, petaMentions.get(r.id) ?? []));
  }

  gabungItem(
    workspaceId: string,
    actorLabel: string,
    sourceItemId: string,
    targetItemId: string,
    overrides?: OverridesGabungDto,
  ): DetailItemDto | null {
    if (sourceItemId === targetItemId) return null;

    const sukses = this.sqlite.transaction((): boolean => {
      const sumber = this.db
        .select()
        .from(items)
        .where(and(eq(items.id, sourceItemId), eq(items.workspace_id, workspaceId)))
        .get();
      const target = this.db
        .select()
        .from(items)
        .where(and(eq(items.id, targetItemId), eq(items.workspace_id, workspaceId)))
        .get();

      if (!sumber || !target || sumber.project_id !== target.project_id) {
        return false;
      }

      const sekarang = new Date().toISOString();
      const nilaiSebelumnya = {
        title: target.title,
        assignee_person_id: target.assignee_person_id,
        due_at: target.due_at,
      };

      if (
        overrides &&
        (overrides.title !== undefined ||
          overrides.assignee_person_id !== undefined ||
          overrides.due_at !== undefined)
      ) {
        this.db
          .update(items)
          .set({
            ...(overrides.title !== undefined ? { title: overrides.title } : {}),
            ...(overrides.assignee_person_id !== undefined
              ? { assignee_person_id: overrides.assignee_person_id }
              : {}),
            ...(overrides.due_at !== undefined ? { due_at: overrides.due_at } : {}),
            updated_at: sekarang,
          })
          .where(eq(items.id, target.id))
          .run();
      }

      // Jangan memindahkan item_mentions.item_id agar unmerge dapat memulihkan bukti asli secara utuh.
      this.db
        .update(items)
        .set({
          canonical_id: target.id,
          review_state: 'confirmed',
          updated_at: sekarang,
        })
        .where(eq(items.id, sumber.id))
        .run();

      this.db
        .insert(itemEvents)
        .values([
          {
            id: crypto.randomUUID(),
            item_id: target.id,
            type: 'merged',
            actor_label: actorLabel,
            payload: JSON.stringify({
              merged_item_id: sumber.id,
              merged_display_code: formatNomorTampil(sumber.display_number),
              previous: nilaiSebelumnya,
            }),
            created_at: sekarang,
          },
          {
            id: crypto.randomUUID(),
            item_id: sumber.id,
            type: 'merged',
            actor_label: actorLabel,
            payload: JSON.stringify({
              target_item_id: target.id,
              target_display_code: formatNomorTampil(target.display_number),
            }),
            created_at: sekarang,
          },
        ])
        .run();

      return true;
    })();

    if (!sukses) return null;
    return this.ambilDetail(workspaceId, targetItemId);
  }

  pisahItem(workspaceId: string, actorLabel: string, itemId: string): DetailItemDto | null {
    const targetLama = this.sqlite.transaction((): string | null => {
      const baris = this.db
        .select()
        .from(items)
        .where(and(eq(items.id, itemId), eq(items.workspace_id, workspaceId)))
        .get();

      if (!baris || !baris.canonical_id) return null;
      const indukId = baris.canonical_id;
      const sekarang = new Date().toISOString();

      this.db
        .update(items)
        .set({
          canonical_id: null,
          updated_at: sekarang,
        })
        .where(eq(items.id, itemId))
        .run();

      this.db
        .insert(itemEvents)
        .values([
          {
            id: crypto.randomUUID(),
            item_id: itemId,
            type: 'unmerged',
            actor_label: actorLabel,
            payload: JSON.stringify({ previous_canonical_id: indukId }),
            created_at: sekarang,
          },
          {
            id: crypto.randomUUID(),
            item_id: indukId,
            type: 'unmerged',
            actor_label: actorLabel,
            payload: JSON.stringify({
              unmerged_item_id: itemId,
              unmerged_display_code: formatNomorTampil(baris.display_number),
            }),
            created_at: sekarang,
          },
        ])
        .run();

      return itemId;
    })();

    if (!targetLama) return null;
    return this.ambilDetail(workspaceId, targetLama);
  }
}
