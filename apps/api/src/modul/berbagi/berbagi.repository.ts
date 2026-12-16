import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import {
  DAFTAR_ALIAS_KUCING,
  formatNomorTampil,
  type ItemDto,
  type ItemKind,
  type MasukanBuatShareLink,
  type MasukanMutasiTamu,
  type MasukanSuntingShareLink,
  type ResponSharedDto,
  type ShareLinkDto,
  type SharePermission,
  type ShareTargetType,
  type WarnaProyek,
  type WorkState,
} from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import {
  guestSessions,
  itemEvents,
  itemMentions,
  items,
  projects,
  shareLinks,
  sources,
} from '../../db/schema.js';
import { sensorPiiTeks } from '../../infra/sensor-pii.js';
import { LABEL_STATUS_KERJA, formatTenggatSnapshot } from '../item/snapshot-event.js';

function hashTokenSha256(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}

export interface KonteksTautanValid {
  shareLink: typeof shareLinks.$inferSelect;
  project: typeof projects.$inferSelect;
  source: typeof sources.$inferSelect | null;
}

export class BerbagiRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  daftarTautan(workspaceId: string): ShareLinkDto[] {
    const rows = this.db
      .select()
      .from(shareLinks)
      .where(and(eq(shareLinks.workspace_id, workspaceId), isNull(shareLinks.revoked_at)))
      .orderBy(desc(shareLinks.created_at))
      .all();

    return rows.map((r) => {
      let targetTitle: string | undefined;
      if (r.target_type === 'project') {
        targetTitle = this.db
          .select({ name: projects.name })
          .from(projects)
          .where(eq(projects.id, r.target_id))
          .get()?.name;
      } else {
        targetTitle = this.db
          .select({ title: sources.title })
          .from(sources)
          .where(eq(sources.id, r.target_id))
          .get()?.title;
      }
      return {
        id: r.id,
        workspace_id: r.workspace_id,
        target_type: r.target_type as ShareTargetType,
        target_id: r.target_id,
        ...(targetTitle ? { target_title: targetTitle } : {}),
        permission: r.permission as SharePermission,
        include_raw_text: Boolean(r.include_raw_text),
        revoked_at: r.revoked_at,
        created_at: r.created_at,
      };
    });
  }

  buatTautan(
    workspaceId: string,
    masukan: MasukanBuatShareLink,
  ): { share: ShareLinkDto; token: string } | null {
    // Verifikasi target milik workspace dan belum diarsipkan.
    let targetTitle: string | undefined;
    if (masukan.target_type === 'project') {
      const p = this.db
        .select()
        .from(projects)
        .where(
          and(
            eq(projects.id, masukan.target_id),
            eq(projects.workspace_id, workspaceId),
            isNull(projects.archived_at),
          ),
        )
        .get();
      if (!p) return null;
      targetTitle = p.name;
    } else {
      const s = this.db
        .select({ title: sources.title, archived_at: projects.archived_at })
        .from(sources)
        .innerJoin(projects, eq(sources.project_id, projects.id))
        .where(and(eq(sources.id, masukan.target_id), eq(sources.workspace_id, workspaceId)))
        .get();
      if (!s || s.archived_at !== null) return null;
      targetTitle = s.title;
    }

    const tokenMentah = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashTokenSha256(tokenMentah);
    const id = crypto.randomUUID();
    const sekarang = new Date().toISOString();

    this.db
      .insert(shareLinks)
      .values({
        id,
        workspace_id: workspaceId,
        target_type: masukan.target_type,
        target_id: masukan.target_id,
        token_hash: tokenHash,
        permission: masukan.permission,
        include_raw_text: masukan.include_raw_text,
        revoked_at: null,
        created_at: sekarang,
      })
      .run();

    return {
      share: {
        id,
        workspace_id: workspaceId,
        target_type: masukan.target_type,
        target_id: masukan.target_id,
        target_title: targetTitle,
        permission: masukan.permission,
        include_raw_text: masukan.include_raw_text,
        revoked_at: null,
        created_at: sekarang,
      },
      token: tokenMentah,
    };
  }

  suntingTautan(
    workspaceId: string,
    shareId: string,
    masukan: MasukanSuntingShareLink,
  ): { share: ShareLinkDto; tokenHash: string } | null {
    const lama = this.db
      .select()
      .from(shareLinks)
      .where(
        and(
          eq(shareLinks.id, shareId),
          eq(shareLinks.workspace_id, workspaceId),
          isNull(shareLinks.revoked_at),
        ),
      )
      .get();
    if (!lama) return null;

    const permissionBaru = masukan.permission ?? (lama.permission as SharePermission);
    const includeRawBaru =
      masukan.include_raw_text !== undefined
        ? masukan.include_raw_text
        : Boolean(lama.include_raw_text);

    this.db
      .update(shareLinks)
      .set({
        permission: permissionBaru,
        include_raw_text: includeRawBaru,
      })
      .where(eq(shareLinks.id, shareId))
      .run();

    return {
      tokenHash: lama.token_hash,
      share: {
        id: lama.id,
        workspace_id: lama.workspace_id,
        target_type: lama.target_type as ShareTargetType,
        target_id: lama.target_id,
        permission: permissionBaru,
        include_raw_text: includeRawBaru,
        revoked_at: lama.revoked_at,
        created_at: lama.created_at,
      },
    };
  }

  cabutTautan(workspaceId: string, shareId: string): string | null {
    const lama = this.db
      .select()
      .from(shareLinks)
      .where(
        and(
          eq(shareLinks.id, shareId),
          eq(shareLinks.workspace_id, workspaceId),
          isNull(shareLinks.revoked_at),
        ),
      )
      .get();
    if (!lama) return null;

    this.db
      .update(shareLinks)
      .set({ revoked_at: new Date().toISOString() })
      .where(eq(shareLinks.id, shareId))
      .run();

    return lama.token_hash;
  }

  /**
   * Validasi token berbagi, pencabutan, dan status arsip proyek SEBELUM menyentuh cache LRU/ETag.
   */
  validasiKonteksTamu(tokenMentah: string): KonteksTautanValid | null {
    if (!tokenMentah || tokenMentah.length < 16) return null;
    const tokenHash = hashTokenSha256(tokenMentah);
    const link = this.db
      .select()
      .from(shareLinks)
      .where(and(eq(shareLinks.token_hash, tokenHash), isNull(shareLinks.revoked_at)))
      .get();
    if (!link) return null;

    if (link.target_type === 'project') {
      const proyek = this.db
        .select()
        .from(projects)
        .where(and(eq(projects.id, link.target_id), isNull(projects.archived_at)))
        .get();
      if (!proyek) return null;
      return { shareLink: link, project: proyek, source: null };
    }

    const sumber = this.db.select().from(sources).where(eq(sources.id, link.target_id)).get();
    if (!sumber) return null;
    const proyek = this.db
      .select()
      .from(projects)
      .where(and(eq(projects.id, sumber.project_id), isNull(projects.archived_at)))
      .get();
    if (!proyek) return null;
    return { shareLink: link, project: proyek, source: sumber };
  }

  pastikanSesiTamu(
    shareLinkId: string,
    cookieMentah?: string,
  ): { aliasName: string; cookieBaru?: string } {
    const sekarangMs = Date.now();
    const sekarangIso = new Date(sekarangMs).toISOString();

    if (cookieMentah) {
      const hashCookie = hashTokenSha256(cookieMentah);
      const ada = this.db
        .select()
        .from(guestSessions)
        .where(
          and(
            eq(guestSessions.share_link_id, shareLinkId),
            eq(guestSessions.token_hash, hashCookie),
          ),
        )
        .get();
      if (ada && ada.expires_at > sekarangIso) {
        return { aliasName: ada.alias_name };
      }
    }

    // Batasi maksimal 100 sesi aktif per tautan (eviksi kedaluwarsa & tertua).
    this.sqlite
      .prepare('DELETE FROM guest_sessions WHERE share_link_id = ? AND expires_at <= ?')
      .run(shareLinkId, sekarangIso);

    const daftarSesi = this.db
      .select({ id: guestSessions.id })
      .from(guestSessions)
      .where(eq(guestSessions.share_link_id, shareLinkId))
      .orderBy(asc(guestSessions.created_at))
      .all();

    if (daftarSesi.length >= 100) {
      const hapusIds = daftarSesi.slice(0, daftarSesi.length - 99).map((s) => s.id);
      this.db.delete(guestSessions).where(inArray(guestSessions.id, hapusIds)).run();
    }

    const tokenBaru = crypto.randomBytes(24).toString('base64url');
    const alias = DAFTAR_ALIAS_KUCING[crypto.randomInt(0, DAFTAR_ALIAS_KUCING.length)]!;
    const kedaluwarsa = new Date(sekarangMs + 7 * 24 * 60 * 60 * 1000).toISOString();

    this.db
      .insert(guestSessions)
      .values({
        id: crypto.randomUUID(),
        share_link_id: shareLinkId,
        token_hash: hashTokenSha256(tokenBaru),
        alias_name: alias,
        expires_at: kedaluwarsa,
        created_at: sekarangIso,
      })
      .run();

    return { aliasName: alias, cookieBaru: tokenBaru };
  }

  private ambilPeopleProyek(projectId: string, workspaceId: string) {
    // Batasi daftar people hanya ke orang yang terlibat dalam item/segmen proyek dibagikan
    // (menjaga isolasi proyek lain di workspace).
    const rows = this.sqlite
      .prepare(
        `
        SELECT DISTINCT p.id, p.display_name
        FROM people p
        WHERE p.workspace_id = ?
          AND (
            p.id IN (SELECT assignee_person_id FROM items WHERE project_id = ? AND assignee_person_id IS NOT NULL)
            OR p.id IN (
              SELECT seg.person_id FROM segments seg
              INNER JOIN sources src ON src.id = seg.source_id
              WHERE src.project_id = ? AND seg.person_id IS NOT NULL
            )
          )
        ORDER BY p.display_name ASC
      `,
      )
      .all(workspaceId, projectId, projectId) as Array<{ id: string; display_name: string }>;
    return rows;
  }

  muatDataTamu(konteks: KonteksTautanValid): Omit<ResponSharedDto, 'guest_alias'> {
    const { shareLink, project, source } = konteks;
    const isSourceScope = shareLink.target_type === 'source' && source !== null;

    const kondisiItem = [
      eq(items.project_id, project.id),
      eq(items.review_state, 'confirmed'),
      isNull(items.canonical_id),
    ];

    if (isSourceScope) {
      kondisiItem.push(
        sql`EXISTS (SELECT 1 FROM item_mentions m WHERE m.item_id = ${items.id} AND m.source_id = ${source.id})`,
      );
    }

    const daftarItemRaw = this.db
      .select()
      .from(items)
      .where(and(...kondisiItem))
      .orderBy(asc(items.display_number))
      .all();

    const peopleProyek = this.ambilPeopleProyek(project.id, project.workspace_id);
    const petaOrang = new Map(peopleProyek.map((p) => [p.id, p.display_name]));

    const itemIds = daftarItemRaw.map((i) => i.id);
    const petaMentions = new Map<string, NonNullable<ItemDto['mentions']>>();

    if (itemIds.length > 0) {
      const anak = this.db
        .select({ id: items.id, canonical_id: items.canonical_id })
        .from(items)
        .where(inArray(items.canonical_id, itemIds))
        .all();
      const anakKeInduk = new Map(anak.map((a) => [a.id, a.canonical_id!]));
      const semuaId = Array.from(new Set([...itemIds, ...anak.map((a) => a.id)]));

      // Isolasi target_type = 'source': hanya muat kutipan dari source target agar sumber lain tidak bocor.
      const mentionRows = this.db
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
        .where(
          isSourceScope
            ? and(inArray(itemMentions.item_id, semuaId), eq(itemMentions.source_id, source.id))
            : inArray(itemMentions.item_id, semuaId),
        )
        .orderBy(asc(itemMentions.created_at))
        .all();

      for (const m of mentionRows) {
        const pemilik = anakKeInduk.get(m.item_id) ?? m.item_id;
        if (!itemIds.includes(pemilik)) continue;
        const list = petaMentions.get(pemilik) ?? [];
        list.push({
          id: m.id,
          item_id: m.item_id,
          source_id: m.source_id,
          source_title: m.source_title ?? null,
          segment_id: m.segment_id,
          segment_idx: m.segment_idx,
          start_offset: m.start_offset,
          end_offset: m.end_offset,
          quote: sensorPiiTeks(m.quote),
          created_at: m.created_at,
        });
        petaMentions.set(pemilik, list);
      }
    }

    const itemsDto: ItemDto[] = daftarItemRaw.map((b) => ({
      id: b.id,
      workspace_id: b.workspace_id,
      project_id: b.project_id,
      display_number: b.display_number,
      display_code: formatNomorTampil(b.display_number),
      kind: b.kind as ItemKind,
      title: sensorPiiTeks(b.title),
      description: sensorPiiTeks(b.description),
      assignee_person_id: b.assignee_person_id,
      assignee_name: b.assignee_person_id
        ? (petaOrang.get(b.assignee_person_id) ?? null)
        : sensorPiiTeks(b.candidate_assignee_name) || null,
      assignee_reason: b.assignee_reason,
      candidate_assignee_name: b.candidate_assignee_name
        ? sensorPiiTeks(b.candidate_assignee_name)
        : null,
      due_at: b.due_at,
      due_raw: b.due_raw,
      due_approx: Boolean(b.due_approx),
      review_state: b.review_state as ItemDto['review_state'],
      work_state: b.work_state as WorkState,
      confidence: b.confidence,
      needs_check: Boolean(b.needs_check),
      possibly_answered: Boolean(b.possibly_answered),
      extractor_tier: b.extractor_tier as ItemDto['extractor_tier'],
      canonical_id: b.canonical_id,
      created_at: b.created_at,
      updated_at: b.updated_at,
      mentions: petaMentions.get(b.id) ?? [],
    }));

    return {
      permission: shareLink.permission as SharePermission,
      target_type: shareLink.target_type as ShareTargetType,
      include_raw_text: Boolean(shareLink.include_raw_text),
      project: {
        id: project.id,
        name: project.name,
        focus_summary: project.focus_summary,
        color: project.color as WarnaProyek,
      },
      source: source
        ? {
            id: source.id,
            title: source.title,
            ...(shareLink.include_raw_text ? { raw_text: sensorPiiTeks(source.raw_text) } : {}),
          }
        : null,
      people: peopleProyek,
      items: itemsDto,
    };
  }

  mutasiItemTamu(params: {
    konteks: KonteksTautanValid;
    itemId: string;
    aliasKucing: string;
    masukan: MasukanMutasiTamu;
  }): { status: 200; item: ItemDto } | { status: 400 | 403 | 404; pesan: string } {
    const { konteks, itemId, aliasKucing, masukan } = params;
    if (konteks.shareLink.permission !== 'edit') {
      return { status: 403, pesan: 'Tautan berbagi ini hanya memiliki izin lihat.' };
    }

    const item = this.db
      .select()
      .from(items)
      .where(and(eq(items.id, itemId), eq(items.project_id, konteks.project.id)))
      .get();

    if (!item || item.review_state !== 'confirmed' || item.canonical_id !== null) {
      return { status: 404, pesan: 'Item terkonfirmasi tidak ditemukan pada tautan ini.' };
    }

    if (konteks.shareLink.target_type === 'source' && konteks.source) {
      const adaDiSumber = this.db
        .select({ id: itemMentions.id })
        .from(itemMentions)
        .where(
          and(eq(itemMentions.item_id, item.id), eq(itemMentions.source_id, konteks.source.id)),
        )
        .get();
      if (!adaDiSumber) {
        return { status: 404, pesan: 'Item tidak termasuk dalam sumber yang dibagikan.' };
      }
    }

    if (masukan.assignee_person_id) {
      const orangDiProyek = this.ambilPeopleProyek(
        konteks.project.id,
        konteks.project.workspace_id,
      );
      if (!orangDiProyek.some((p) => p.id === masukan.assignee_person_id)) {
        return {
          status: 400,
          pesan: 'Penanggung jawab yang dipilih tidak terdaftar pada proyek yang dibagikan.',
        };
      }
    }

    const sekarang = new Date().toISOString();
    const workBaru = masukan.work_state ?? (item.work_state as WorkState);
    const titleBaru = masukan.title ?? item.title;
    const descBaru = masukan.description ?? item.description;
    const pjBaru =
      masukan.assignee_person_id !== undefined
        ? masukan.assignee_person_id
        : item.assignee_person_id;
    const dueBaru = masukan.due_at !== undefined ? masukan.due_at : item.due_at;

    this.sqlite.transaction(() => {
      this.db
        .update(items)
        .set({
          title: titleBaru,
          description: descBaru,
          work_state: workBaru,
          assignee_person_id: pjBaru,
          due_at: dueBaru,
          updated_at: sekarang,
        })
        .where(eq(items.id, item.id))
        .run();

      this.db
        .insert(itemEvents)
        .values({
          id: crypto.randomUUID(),
          item_id: item.id,
          type: workBaru !== item.work_state ? 'status_changed' : 'edited',
          actor_label: aliasKucing,
          payload: JSON.stringify({
            guest: true,
            from_work: item.work_state,
            to_work: workBaru,
            from_label: LABEL_STATUS_KERJA[item.work_state as WorkState] ?? item.work_state,
            to_label: LABEL_STATUS_KERJA[workBaru as WorkState] ?? workBaru,
            due_display: formatTenggatSnapshot(
              masukan.due_at !== undefined ? masukan.due_at : item.due_at,
            ),
          }),
          created_at: sekarang,
        })
        .run();
    })();

    const orangProyek = this.ambilPeopleProyek(konteks.project.id, konteks.project.workspace_id);
    const petaOrang = new Map(orangProyek.map((p) => [p.id, p.display_name]));

    return {
      status: 200,
      item: {
        id: item.id,
        workspace_id: item.workspace_id,
        project_id: item.project_id,
        display_number: item.display_number,
        display_code: formatNomorTampil(item.display_number),
        kind: item.kind as ItemKind,
        title: titleBaru,
        description: descBaru,
        assignee_person_id: pjBaru,
        assignee_name: pjBaru ? (petaOrang.get(pjBaru) ?? null) : null,
        assignee_reason: item.assignee_reason,
        candidate_assignee_name: null,
        due_at: dueBaru,
        due_raw: item.due_raw,
        due_approx: Boolean(item.due_approx),
        review_state: item.review_state as ItemDto['review_state'],
        work_state: workBaru,
        confidence: item.confidence,
        needs_check: Boolean(item.needs_check),
        possibly_answered: Boolean(item.possibly_answered),
        extractor_tier: item.extractor_tier as ItemDto['extractor_tier'],
        canonical_id: item.canonical_id,
        created_at: item.created_at,
        updated_at: sekarang,
      },
    };
  }
}
