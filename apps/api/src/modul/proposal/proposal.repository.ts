import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import {
  formatNomorTampil,
  type OverridesGabungDto,
  type ProposalItemDto,
  type ProposalStatus,
} from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { itemEvents, itemProposals, items } from '../../db/schema.js';
import { LABEL_STATUS_KERJA } from '../item/snapshot-event.js';

export class ProposalRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  daftarPerProyek(
    workspaceId: string,
    projectId: string,
    status?: ProposalStatus,
  ): ProposalItemDto[] {
    const kondisi = [
      eq(itemProposals.workspace_id, workspaceId),
      eq(itemProposals.project_id, projectId),
    ];
    if (status) {
      kondisi.push(eq(itemProposals.status, status));
    }

    const rows = this.db
      .select({
        proposal: itemProposals,
        target_display_number: items.display_number,
        target_title: items.title,
      })
      .from(itemProposals)
      .leftJoin(items, eq(itemProposals.target_item_id, items.id))
      .where(and(...kondisi))
      .orderBy(desc(itemProposals.created_at))
      .all();

    return rows.map(({ proposal: p, target_display_number, target_title }) => ({
      id: p.id,
      workspace_id: p.workspace_id,
      project_id: p.project_id,
      source_id: p.source_id,
      draft_item_id: p.draft_item_id,
      target_item_id: p.target_item_id,
      ...(target_display_number !== null
        ? {
            target_display_number,
            target_display_code: formatNomorTampil(target_display_number),
          }
        : {}),
      ...(target_title !== null ? { target_title } : {}),
      proposal_type: p.proposal_type as ProposalItemDto['proposal_type'],
      proposed_payload: (() => {
        try {
          return JSON.parse(p.proposed_payload) as Record<string, unknown>;
        } catch {
          return {};
        }
      })(),
      score: p.score,
      status: p.status as ProposalStatus,
      created_at: p.created_at,
      resolved_at: p.resolved_at,
    }));
  }

  terima(
    workspaceId: string,
    actorLabel: string,
    proposalId: string,
    overrides?: OverridesGabungDto,
  ): ProposalItemDto | null {
    const hasil = this.sqlite.transaction((): ProposalItemDto | null => {
      const proposal = this.db
        .select()
        .from(itemProposals)
        .where(and(eq(itemProposals.id, proposalId), eq(itemProposals.workspace_id, workspaceId)))
        .get();

      if (!proposal || proposal.status !== 'pending') return null;

      const sekarang = new Date().toISOString();
      let payloadObj: Record<string, unknown> = {};
      try {
        payloadObj = JSON.parse(proposal.proposed_payload) as Record<string, unknown>;
      } catch {
        payloadObj = {};
      }

      if (proposal.proposal_type === 'merge' && proposal.draft_item_id) {
        const target = this.db
          .select()
          .from(items)
          .where(eq(items.id, proposal.target_item_id))
          .get();
        const sumber = this.db
          .select()
          .from(items)
          .where(eq(items.id, proposal.draft_item_id))
          .get();

        const nilaiSebelumnya = target
          ? {
              title: target.title,
              assignee_person_id: target.assignee_person_id,
              due_at: target.due_at,
            }
          : null;

        if (
          target &&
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

        this.db
          .update(items)
          .set({
            canonical_id: proposal.target_item_id,
            review_state: 'confirmed',
            updated_at: sekarang,
          })
          .where(eq(items.id, proposal.draft_item_id))
          .run();

        this.db
          .insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: proposal.target_item_id,
            type: 'merged',
            actor_label: actorLabel,
            payload: JSON.stringify({
              merged_item_id: proposal.draft_item_id,
              merged_display_code: sumber ? formatNomorTampil(sumber.display_number) : undefined,
              via_proposal: proposal.id,
              ...(nilaiSebelumnya ? { previous: nilaiSebelumnya } : {}),
            }),
            created_at: sekarang,
          })
          .run();
      } else if (proposal.proposal_type === 'status_done') {
        this.db
          .update(items)
          .set({ work_state: 'done', updated_at: sekarang })
          .where(eq(items.id, proposal.target_item_id))
          .run();
        this.db
          .insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: proposal.target_item_id,
            type: 'status_changed',
            actor_label: actorLabel,
            payload: JSON.stringify({
              to_work: 'done',
              to_label: LABEL_STATUS_KERJA.done,
              via_proposal: proposal.id,
            }),
            created_at: sekarang,
          })
          .run();
      } else if (proposal.proposal_type === 'status_drop') {
        this.db
          .update(items)
          .set({ work_state: 'dropped', updated_at: sekarang })
          .where(eq(items.id, proposal.target_item_id))
          .run();
        this.db
          .insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: proposal.target_item_id,
            type: 'status_changed',
            actor_label: actorLabel,
            payload: JSON.stringify({ to_work: 'dropped', via_proposal: proposal.id }),
            created_at: sekarang,
          })
          .run();
      } else if (
        proposal.proposal_type === 'status_postpone' &&
        typeof payloadObj.new_due_at === 'string'
      ) {
        this.db
          .update(items)
          .set({ due_at: payloadObj.new_due_at, updated_at: sekarang })
          .where(eq(items.id, proposal.target_item_id))
          .run();
        this.db
          .insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: proposal.target_item_id,
            type: 'due_changed',
            actor_label: actorLabel,
            payload: JSON.stringify({
              new_due_at: payloadObj.new_due_at,
              via_proposal: proposal.id,
            }),
            created_at: sekarang,
          })
          .run();
      }

      this.db
        .update(itemProposals)
        .set({ status: 'accepted', resolved_at: sekarang })
        .where(eq(itemProposals.id, proposal.id))
        .run();

      return {
        id: proposal.id,
        workspace_id: proposal.workspace_id,
        project_id: proposal.project_id,
        source_id: proposal.source_id,
        draft_item_id: proposal.draft_item_id,
        target_item_id: proposal.target_item_id,
        proposal_type: proposal.proposal_type as ProposalItemDto['proposal_type'],
        proposed_payload: payloadObj,
        score: proposal.score,
        status: 'accepted',
        created_at: proposal.created_at,
        resolved_at: sekarang,
      };
    })();

    return hasil;
  }

  abaikan(workspaceId: string, proposalId: string): ProposalItemDto | null {
    const proposal = this.db
      .select()
      .from(itemProposals)
      .where(and(eq(itemProposals.id, proposalId), eq(itemProposals.workspace_id, workspaceId)))
      .get();

    if (!proposal || proposal.status !== 'pending') return null;
    const sekarang = new Date().toISOString();

    this.db
      .update(itemProposals)
      .set({ status: 'dismissed', resolved_at: sekarang })
      .where(eq(itemProposals.id, proposal.id))
      .run();

    let payloadObj: Record<string, unknown> = {};
    try {
      payloadObj = JSON.parse(proposal.proposed_payload) as Record<string, unknown>;
    } catch {
      payloadObj = {};
    }

    return {
      id: proposal.id,
      workspace_id: proposal.workspace_id,
      project_id: proposal.project_id,
      source_id: proposal.source_id,
      draft_item_id: proposal.draft_item_id,
      target_item_id: proposal.target_item_id,
      proposal_type: proposal.proposal_type as ProposalItemDto['proposal_type'],
      proposed_payload: payloadObj,
      score: proposal.score,
      status: 'dismissed',
      created_at: proposal.created_at,
      resolved_at: sekarang,
    };
  }
}
