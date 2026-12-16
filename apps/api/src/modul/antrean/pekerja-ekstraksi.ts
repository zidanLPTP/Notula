import crypto from 'node:crypto';
import { and, asc, eq, inArray, isNull, lte, ne } from 'drizzle-orm';
import {
  AMBANG_USULAN_GABUNG,
  extract,
  kemiripanJudul,
  MODEL_KLASIFIER_BAWAAN,
  parseSource,
  similarity,
  type HasilUraiSumber,
} from '@notula/nlp';
import type { MetaSumberDto } from '@notula/shared';
import type { KoneksiBasisData } from '../../db/client.js';
import {
  guestSessions,
  itemEvents,
  itemMentions,
  itemProposals,
  items,
  people,
  projects,
  segments,
  sessions,
  sources,
  users,
  workspaces,
} from '../../db/schema.js';
import { jalankanPemeriksaanLapis1 } from '../../llm/lapis1.js';
import type { BarisJob } from './antrean.repository.js';

function uraiMeta(rawMeta: string): MetaSumberDto {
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

function petakanTipeUsulanStatus(
  tipe: 'done' | 'postpone' | 'drop',
): 'status_done' | 'status_postpone' | 'status_drop' {
  if (tipe === 'done') return 'status_done';
  if (tipe === 'postpone') return 'status_postpone';
  return 'status_drop';
}

export interface OpsiLapis1Worker {
  encryptionKey: string;
  allowLocalLlmUrl: boolean;
}

export async function jalankanEkstraksiSumber(
  koneksiDb: KoneksiBasisData,
  payload: { sourceId: string; mode?: 'initial' | 'reprocess' },
  opsiLapis1?: OpsiLapis1Worker,
): Promise<void> {
  const { db, sqlite } = koneksiDb;
  const sourceRow = db.select().from(sources).where(eq(sources.id, payload.sourceId)).get();
  if (!sourceRow) return;

  const projectRow = db.select().from(projects).where(eq(projects.id, sourceRow.project_id)).get();
  const workspaceRow = db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, sourceRow.workspace_id))
    .get();
  const ownerRow = workspaceRow
    ? db.select().from(users).where(eq(users.id, workspaceRow.owner_id)).get()
    : undefined;

  try {
    db.update(sources)
      .set({ status: 'processing', progress_step: 'Menyiapkan naskah sumber...', error: null })
      .where(eq(sources.id, sourceRow.id))
      .run();

    const meta = uraiMeta(sourceRow.meta);
    let segmenSaatIni = db
      .select()
      .from(segments)
      .where(eq(segments.source_id, sourceRow.id))
      .orderBy(asc(segments.idx))
      .all();

    let hasilUrai: HasilUraiSumber;
    if (segmenSaatIni.length === 0 || payload.mode === 'reprocess') {
      if (!sourceRow.raw_text) {
        throw new Error('Teks mentah sumber sudah dihapus sehingga tidak dapat diekstrak ulang.');
      }
      hasilUrai = parseSource({
        rawText: sourceRow.raw_text,
        type: sourceRow.type === 'audio' ? 'audio' : 'text',
        tz: ownerRow?.tz ?? 'Asia/Jakarta',
        occurredAt: sourceRow.occurred_at,
        singleSpeakerOwner: Boolean(meta.single_speaker_owner),
      });

      const segmenBaru = hasilUrai.segments.map((s) => ({
        id: crypto.randomUUID(),
        source_id: sourceRow.id,
        idx: s.idx,
        speaker_label: s.speaker_label,
        is_phone_label: s.is_phone_label,
        person_id: null,
        ts: s.ts,
        start_ms: s.start_ms,
        end_ms: s.end_ms,
        text: s.text,
      }));

      sqlite.transaction(() => {
        db.delete(segments).where(eq(segments.source_id, sourceRow.id)).run();
        if (segmenBaru.length > 0) {
          db.insert(segments).values(segmenBaru).run();
        }
      })();

      segmenSaatIni = db
        .select()
        .from(segments)
        .where(eq(segments.source_id, sourceRow.id))
        .orderBy(asc(segments.idx))
        .all();
    } else {
      hasilUrai = {
        detected_format: meta.detected_format,
        has_speakers: meta.has_speakers,
        single_speaker_owner: meta.single_speaker_owner,
        participants: meta.participants,
        filtered_system_count: meta.filtered_system_count,
        line_count: meta.line_count,
        segments: segmenSaatIni.map((s) => ({
          idx: s.idx,
          speaker_label: s.speaker_label,
          is_phone_label: Boolean(s.is_phone_label),
          ts: s.ts,
          start_ms: s.start_ms,
          end_ms: s.end_ms,
          text: s.text,
          offset_start: 0,
          offset_end: s.text.length,
        })),
      };
    }

    db.update(sources)
      .set({ progress_step: 'Mencari tugas, keputusan, dan tenggat...' })
      .where(eq(sources.id, sourceRow.id))
      .run();

    const daftarOrang = db
      .select()
      .from(people)
      .where(eq(people.workspace_id, sourceRow.workspace_id))
      .all()
      .map((p) => ({
        id: p.id,
        displayName: p.display_name,
        aliases: (() => {
          try {
            return JSON.parse(p.aliases) as string[];
          } catch {
            return [];
          }
        })(),
      }));

    const proyekKonteks = projectRow
      ? {
          name: projectRow.name,
          category: projectRow.category,
          focusSummary: projectRow.focus_summary,
          startDate: projectRow.start_date,
          endDate: projectRow.end_date,
        }
      : undefined;

    const hasilEkstraksi = extract(hasilUrai, {
      people: daftarOrang,
      ownerName: ownerRow?.name ?? 'Pemilik',
      tz: ownerRow?.tz ?? 'Asia/Jakarta',
      occurredAt: sourceRow.occurred_at,
      anchorFallbackIso: sourceRow.created_at,
      projectContext: proyekKonteks,
      mode: 'hybrid',
      model: MODEL_KLASIFIER_BAWAAN,
    });

    const hasilLapis1 = opsiLapis1
      ? await jalankanPemeriksaanLapis1({
          db,
          workspaceId: sourceRow.workspace_id,
          encryptionKey: opsiLapis1.encryptionKey,
          allowLocalLlmUrl: opsiLapis1.allowLocalLlmUrl,
          itemsLapis0: hasilEkstraksi.items,
          segmenList: hasilUrai.segments,
          people: daftarOrang,
          participants: hasilUrai.participants,
          tz: ownerRow?.tz ?? 'Asia/Jakarta',
          anchorIso: sourceRow.occurred_at ?? sourceRow.created_at,
          projectContext: proyekKonteks,
        })
      : { items: hasilEkstraksi.items, llmCalls: 0, llmMs: 0, usedFallbackToRules: false };

    const itemFinalUntukSimpan = hasilLapis1.items;

    db.update(sources)
      .set({ progress_step: 'Menyimpan draf hasil ekstraksi dan bukti...' })
      .where(eq(sources.id, sourceRow.id))
      .run();

    const petaSegmenByIdx = new Map(segmenSaatIni.map((s) => [s.idx, s]));
    const sekarangIso = new Date().toISOString();

    sqlite.transaction(() => {
      if (payload.mode === 'reprocess') {
        // Pertahankan item confirmed; hanya hapus draf item dan usulan pending dari sumber ini.
        const mentionMilikSumber = db
          .select({ item_id: itemMentions.item_id })
          .from(itemMentions)
          .where(eq(itemMentions.source_id, sourceRow.id))
          .all();

        const kandidatItemIds = Array.from(new Set(mentionMilikSumber.map((m) => m.item_id)));
        if (kandidatItemIds.length > 0) {
          db.delete(items)
            .where(and(inArray(items.id, kandidatItemIds), eq(items.review_state, 'draft')))
            .run();
        }
        db.delete(itemProposals)
          .where(
            and(eq(itemProposals.source_id, sourceRow.id), eq(itemProposals.status, 'pending')),
          )
          .run();
      }

      const jumlahItem = itemFinalUntukSimpan.length;
      let nomorBerikutnya = 1;
      if (jumlahItem > 0) {
        const ws = db
          .select({ next_item_number: workspaces.next_item_number })
          .from(workspaces)
          .where(eq(workspaces.id, sourceRow.workspace_id))
          .get();
        nomorBerikutnya = ws?.next_item_number ?? 1;
        db.update(workspaces)
          .set({ next_item_number: nomorBerikutnya + jumlahItem })
          .where(eq(workspaces.id, sourceRow.workspace_id))
          .run();
      }

      const drafBaruUntukProposal: Array<{
        id: string;
        title: string;
        assigneePersonId: string | null;
        assigneeName: string | null;
        dueAt: string | null;
      }> = [];

      for (let i = 0; i < itemFinalUntukSimpan.length; i += 1) {
        const item = itemFinalUntukSimpan[i]!;
        const itemId = crypto.randomUUID();
        const displayNumber = nomorBerikutnya + i;
        const assigneePersonId = item.assignee?.personId ?? null;
        const candidateName = !assigneePersonId && item.assignee?.name ? item.assignee.name : null;

        db.insert(items)
          .values({
            id: itemId,
            workspace_id: sourceRow.workspace_id,
            project_id: sourceRow.project_id,
            display_number: displayNumber,
            kind: item.kind,
            title: item.title,
            description: '',
            assignee_person_id: assigneePersonId,
            assignee_reason: item.assignee?.reason ?? null,
            candidate_assignee_name: candidateName,
            due_at: item.due?.resolved ? item.due.iso : null,
            due_raw: item.due?.raw ?? null,
            due_approx: Boolean(item.due?.approx),
            review_state: 'draft',
            work_state: 'todo',
            confidence: item.confidence,
            needs_check: item.needsCheck,
            possibly_answered: Boolean(item.possiblyAnswered),
            extractor_tier: item.triggers.includes('lapis1') ? 'llm' : item.tier,
            canonical_id: null,
            created_at: sekarangIso,
            updated_at: sekarangIso,
          })
          .run();

        drafBaruUntukProposal.push({
          id: itemId,
          title: item.title,
          assigneePersonId,
          assigneeName: candidateName,
          dueAt: item.due?.resolved ? item.due.iso : null,
        });

        for (const bukti of item.evidence) {
          const segRow = petaSegmenByIdx.get(bukti.segmentIdx);
          db.insert(itemMentions)
            .values({
              id: crypto.randomUUID(),
              item_id: itemId,
              source_id: sourceRow.id,
              segment_id: segRow?.id ?? null,
              segment_idx: bukti.segmentIdx,
              start_offset: bukti.start,
              end_offset: bukti.end,
              quote: bukti.quote.slice(0, 200),
              created_at: sekarangIso,
            })
            .run();
        }

        db.insert(itemEvents)
          .values({
            id: crypto.randomUUID(),
            item_id: itemId,
            type: 'created',
            actor_label: 'Notula',
            payload: JSON.stringify({
              source_id: sourceRow.id,
              tier: item.tier,
            }),
            created_at: sekarangIso,
          })
          .run();
      }

      // Muat item confirmed yang terbuka di proyek yang sama untuk usulan gabung & usulan status.
      const itemTerbuka = db
        .select({
          id: items.id,
          title: items.title,
          assignee_person_id: items.assignee_person_id,
          candidate_assignee_name: items.candidate_assignee_name,
          due_at: items.due_at,
        })
        .from(items)
        .where(
          and(
            eq(items.project_id, sourceRow.project_id),
            eq(items.review_state, 'confirmed'),
            isNull(items.canonical_id),
            ne(items.work_state, 'done'),
            ne(items.work_state, 'dropped'),
          ),
        )
        .all();

      // Usulan penggabungan lintas sumber (tidak pernah auto-merge meski sim >= 0.90).
      if (drafBaruUntukProposal.length > 0 && itemTerbuka.length > 0) {
        const petaNamaPj = new Map(daftarOrang.map((o) => [o.id, o.displayName]));
        for (const draf of drafBaruUntukProposal) {
          let targetMirip: { id: string; skor: number } | null = null;
          for (const kandidat of itemTerbuka) {
            const skor = similarity(
              {
                title: draf.title,
                assigneePersonId: draf.assigneePersonId,
                assigneeName:
                  draf.assigneeName ??
                  (draf.assigneePersonId ? (petaNamaPj.get(draf.assigneePersonId) ?? null) : null),
                dueAt: draf.dueAt,
              },
              {
                title: kandidat.title,
                assigneePersonId: kandidat.assignee_person_id,
                assigneeName:
                  kandidat.candidate_assignee_name ??
                  (kandidat.assignee_person_id
                    ? (petaNamaPj.get(kandidat.assignee_person_id) ?? null)
                    : null),
                dueAt: kandidat.due_at,
              },
            );
            if (skor >= AMBANG_USULAN_GABUNG && (!targetMirip || skor > targetMirip.skor)) {
              targetMirip = { id: kandidat.id, skor };
            }
          }
          if (targetMirip) {
            db.insert(itemProposals)
              .values({
                id: crypto.randomUUID(),
                workspace_id: sourceRow.workspace_id,
                project_id: sourceRow.project_id,
                source_id: sourceRow.id,
                draft_item_id: draf.id,
                target_item_id: targetMirip.id,
                proposal_type: 'merge',
                proposed_payload: JSON.stringify({ draft_title: draf.title }),
                score: targetMirip.skor,
                status: 'pending',
                created_at: sekarangIso,
                resolved_at: null,
              })
              .run();
          }
        }
      }

      // Hubungkan usulan perubahan status dengan item confirmed yang terbuka di proyek yang sama.
      if (hasilEkstraksi.statusProposals.length > 0 && itemTerbuka.length > 0) {
        for (const usulan of hasilEkstraksi.statusProposals) {
          let targetTerbaik: { id: string; skor: number } | null = null;
          for (const kandidat of itemTerbuka) {
            const skor = kemiripanJudul(usulan.targetHint, kandidat.title);
            if (skor >= 0.4 && (!targetTerbaik || skor > targetTerbaik.skor)) {
              targetTerbaik = { id: kandidat.id, skor };
            }
          }
          if (targetTerbaik) {
            db.insert(itemProposals)
              .values({
                id: crypto.randomUUID(),
                workspace_id: sourceRow.workspace_id,
                project_id: sourceRow.project_id,
                source_id: sourceRow.id,
                draft_item_id: null,
                target_item_id: targetTerbaik.id,
                proposal_type: petakanTipeUsulanStatus(usulan.type),
                proposed_payload: JSON.stringify({
                  new_due_at: usulan.newDue ?? null,
                  quote: usulan.evidence[0]?.quote ?? '',
                }),
                score: targetTerbaik.skor,
                status: 'pending',
                created_at: sekarangIso,
                resolved_at: null,
              })
              .run();
          }
        }
      }

      const metaTerbaru: MetaSumberDto = {
        ...meta,
        nlp_ms: hasilEkstraksi.stats.ms,
        llm_ms: hasilLapis1.llmMs,
      };

      const hapusSegera = sourceRow.retention === 'delete_after_processing';
      if (hapusSegera) {
        db.delete(segments).where(eq(segments.source_id, sourceRow.id)).run();
      }

      db.update(sources)
        .set({
          raw_text: hapusSegera ? null : sourceRow.raw_text,
          meta: JSON.stringify(metaTerbaru),
          status: 'done',
          progress_step: 'Selesai diekstrak',
          error: null,
        })
        .where(eq(sources.id, sourceRow.id))
        .run();
    })();

    if (sourceRow.retention === 'delete_after_processing') {
      sqlite.exec("INSERT INTO segments_fts(segments_fts) VALUES ('optimize');");
      try {
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
      } catch {
        // Abaikan pada DB :memory:.
      }
    }
  } catch (err) {
    const pesan = err instanceof Error ? err.message : 'Gagal memproses sumber.';
    db.update(sources)
      .set({
        status: 'failed',
        progress_step: 'Gagal diproses',
        error: pesan.slice(0, 400),
      })
      .where(eq(sources.id, sourceRow.id))
      .run();
    throw err;
  }
}

export function jalankanSweepRetention(
  koneksiDb: KoneksiBasisData,
  sekarangIso: string = new Date().toISOString(),
  runVacuum: boolean = false,
): number {
  const { db, sqlite } = koneksiDb;
  const kandidat = db
    .select({ id: sources.id })
    .from(sources)
    .where(and(inArray(sources.retention, ['7d', '30d']), lte(sources.delete_at, sekarangIso)))
    .all();

  let disapu = 0;
  sqlite.transaction(() => {
    for (const s of kandidat) {
      const ubahSegmen = db.delete(segments).where(eq(segments.source_id, s.id)).run();
      const sumber = db
        .select({ raw_text: sources.raw_text })
        .from(sources)
        .where(eq(sources.id, s.id))
        .get();
      if (sumber?.raw_text !== null || ubahSegmen.changes > 0) {
        db.update(sources).set({ raw_text: null }).where(eq(sources.id, s.id)).run();
        disapu += 1;
      }
    }
  })();

  if (disapu > 0) {
    sqlite.exec("INSERT INTO segments_fts(segments_fts) VALUES ('optimize');");
    try {
      sqlite.pragma('wal_checkpoint(TRUNCATE)');
      if (runVacuum) {
        sqlite.exec('VACUUM;');
      }
    } catch {
      // Abaikan pada DB :memory:.
    }
  }

  return disapu;
}

export function jalankanSweepSessions(
  koneksiDb: KoneksiBasisData,
  sekarangIso: string = new Date().toISOString(),
): number {
  const resPemilik = koneksiDb.db
    .delete(sessions)
    .where(lte(sessions.expires_at, sekarangIso))
    .run();
  const resTamu = koneksiDb.db
    .delete(guestSessions)
    .where(lte(guestSessions.expires_at, sekarangIso))
    .run();
  return resPemilik.changes + resTamu.changes;
}

export async function eksekusiJob(
  koneksiDb: KoneksiBasisData,
  job: BarisJob,
  opsiLapis1?: OpsiLapis1Worker,
): Promise<void> {
  if (job.type === 'extract_source') {
    const sourceId = String(job.payload.sourceId ?? '');
    const mode = job.payload.mode === 'reprocess' ? 'reprocess' : 'initial';
    if (!sourceId) return;
    await jalankanEkstraksiSumber(koneksiDb, { sourceId, mode }, opsiLapis1);
    return;
  }
  if (job.type === 'sweep_retention') {
    const sekarangIso =
      typeof job.payload.nowIso === 'string' ? job.payload.nowIso : new Date().toISOString();
    jalankanSweepRetention(koneksiDb, sekarangIso);
    return;
  }
  if (job.type === 'sweep_sessions') {
    jalankanSweepSessions(koneksiDb);
  }
}
