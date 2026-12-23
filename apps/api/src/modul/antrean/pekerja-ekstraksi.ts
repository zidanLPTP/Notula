import crypto from 'node:crypto';
import { and, asc, eq, inArray, isNotNull, isNull, lte, ne, or, sql } from 'drizzle-orm';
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
import { bersihkanFisikRetensi, type KoneksiBasisData } from '../../db/client.js';
import { bacaJsonKolom } from '../../db/json-kolom.js';
import {
  aiSettings,
  authTokens,
  documentChunks,
  guestSessions,
  itemEvents,
  itemMentions,
  itemProposals,
  items,
  people,
  projectDocuments,
  projects,
  segments,
  sessions,
  sources,
  users,
  workspaces,
} from '../../db/schema.js';
import { jalankanPemeriksaanLapis1 } from '../../llm/lapis1.js';
import {
  jalankanEkstraksiLlmUtama,
  type AlasanFallbackLlm,
  type OpsiEnvLlmServer,
} from '../../llm/utama.js';
import type { BarisJob } from './antrean.repository.js';

const META_FALLBACK: MetaSumberDto = {
  detected_format: 'free_text',
  has_speakers: false,
  single_speaker_owner: false,
  participants: [],
  filtered_system_count: 0,
  line_count: 0,
  parse_ms: 0,
};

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
  envLlm?: OpsiEnvLlmServer;
}

export async function jalankanEkstraksiSumber(
  koneksiDb: KoneksiBasisData,
  payload: { sourceId: string; mode?: 'initial' | 'reprocess' },
  opsiLapis1?: OpsiLapis1Worker,
): Promise<void> {
  const { db, pool } = koneksiDb;
  const [sourceRow] = await db.select().from(sources).where(eq(sources.id, payload.sourceId)).limit(1);
  if (!sourceRow) return;

  const [projectRow] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, sourceRow.project_id))
    .limit(1);
  const [workspaceRow] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, sourceRow.workspace_id))
    .limit(1);
  const ownerRow = workspaceRow
    ? (await db.select().from(users).where(eq(users.id, workspaceRow.owner_id)).limit(1))[0]
    : undefined;

  try {
    await db
      .update(sources)
      .set({ status: 'processing', progress_step: 'Menyiapkan naskah sumber...', error: null })
      .where(eq(sources.id, sourceRow.id));

    const meta = bacaJsonKolom<MetaSumberDto>(sourceRow.meta, META_FALLBACK);
    let segmenSaatIni = await db
      .select()
      .from(segments)
      .where(eq(segments.source_id, sourceRow.id))
      .orderBy(asc(segments.idx));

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

      await db.transaction(async (tx) => {
        await tx.delete(segments).where(eq(segments.source_id, sourceRow.id));
        if (segmenBaru.length > 0) {
          await tx.insert(segments).values(segmenBaru);
        }
      });

      segmenSaatIni = await db
        .select()
        .from(segments)
        .where(eq(segments.source_id, sourceRow.id))
        .orderBy(asc(segments.idx));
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

    await db
      .update(sources)
      .set({ progress_step: 'Mencari tugas, keputusan, dan tenggat...' })
      .where(eq(sources.id, sourceRow.id));

    const orangRows = await db
      .select()
      .from(people)
      .where(
        and(
          eq(people.workspace_id, sourceRow.workspace_id),
          eq(people.project_id, sourceRow.project_id),
        ),
      );
    const daftarOrang = orangRows.map((p) => {
      const rawAliases = bacaJsonKolom<unknown>(p.aliases, []);
      return {
        id: p.id,
        displayName: p.display_name,
        aliases: Array.isArray(rawAliases)
          ? rawAliases.filter((a): a is string => typeof a === 'string')
          : [],
      };
    });

    const proyekKonteks = projectRow
      ? {
          name: projectRow.name,
          category: projectRow.category,
          focusSummary: projectRow.focus_summary,
          startDate: projectRow.start_date,
          endDate: projectRow.end_date,
        }
      : undefined;

    const [settingAi] = await db
      .select({
        mode: aiSettings.mode,
        extraction_strategy: aiSettings.extraction_strategy,
      })
      .from(aiSettings)
      .where(eq(aiSettings.workspace_id, sourceRow.workspace_id))
      .limit(1);

    const modeAi = settingAi?.mode ?? 'off';
    const strategiAi =
      settingAi?.extraction_strategy === 'llm_first' ? 'llm_first' : 'selective';

    const anchorIsoSumber = sourceRow.occurred_at ?? sourceRow.created_at;
    const tzPemilik = ownerRow?.tz ?? 'Asia/Jakarta';

    let itemFinalUntukSimpan: ReturnType<typeof extract>['items'] = [];
    let statusProposalsUntukSimpan: ReturnType<typeof extract>['statusProposals'] = [];
    let nlpMs = 0;
    let llmMs = 0;
    let modeEkstraksiMeta: MetaSumberDto['modeEkstraksi'] = 'off';
    let jalurHasilMeta: MetaSumberDto['jalurHasil'] = 'lokal';
    let alasanFallbackMeta: AlasanFallbackLlm | undefined;

    const pilihanMesinSumber = meta.pilihanMesin;
    const paksaLokal = pilihanMesinSumber === 'lokal';

    if (!paksaLokal && opsiLapis1 && modeAi !== 'off' && strategiAi === 'llm_first') {
      modeEkstraksiMeta = 'llm_first';
      const chunksDok = await db
        .select({
          filename: projectDocuments.filename,
          page_number: documentChunks.page_number,
          element_type: documentChunks.element_type,
          content_text: documentChunks.content_text,
        })
        .from(documentChunks)
        .innerJoin(projectDocuments, eq(documentChunks.document_id, projectDocuments.id))
        .where(
          and(
            eq(documentChunks.workspace_id, sourceRow.workspace_id),
            eq(documentChunks.project_id, sourceRow.project_id),
          ),
        )
        .limit(8);

      const konteksDokumen =
        chunksDok.length > 0
          ? chunksDok
              .map((c) => {
                const hal = c.page_number ? `Hal. ${c.page_number}` : c.element_type;
                return `[Dokumen: ${c.filename} | ${hal}] ${c.content_text.slice(0, 450)}`;
              })
              .join('\n')
              .slice(0, 4000)
          : undefined;

      const hasilUtama = await jalankanEkstraksiLlmUtama({
        db,
        workspaceId: sourceRow.workspace_id,
        encryptionKey: opsiLapis1.encryptionKey,
        allowLocalLlmUrl: opsiLapis1.allowLocalLlmUrl,
        envLlm: opsiLapis1.envLlm,
        segmenList: hasilUrai.segments,
        people: daftarOrang,
        tz: tzPemilik,
        anchorIso: anchorIsoSumber,
        projectContext: proyekKonteks,
        ...(konteksDokumen ? { konteksDokumen } : {}),
      });

      if (hasilUtama.berhasil) {
        itemFinalUntukSimpan = hasilUtama.items;
        llmMs = hasilUtama.llmMs;
        jalurHasilMeta = 'lanjutan';
      } else {
        const hasilLokal = extract(hasilUrai, {
          people: daftarOrang,
          ownerName: ownerRow?.name ?? 'Pemilik',
          tz: tzPemilik,
          occurredAt: sourceRow.occurred_at,
          anchorFallbackIso: sourceRow.created_at,
          projectContext: proyekKonteks,
          mode: 'hybrid',
          model: MODEL_KLASIFIER_BAWAAN,
        });
        itemFinalUntukSimpan = hasilLokal.items;
        statusProposalsUntukSimpan = hasilLokal.statusProposals;
        nlpMs = hasilLokal.stats.ms;
        llmMs = hasilUtama.llmMs;
        jalurHasilMeta = 'fallback_lokal';
        alasanFallbackMeta = hasilUtama.alasanFallback;
      }
    } else {
      const hasilEkstraksi = extract(hasilUrai, {
        people: daftarOrang,
        ownerName: ownerRow?.name ?? 'Pemilik',
        tz: tzPemilik,
        occurredAt: sourceRow.occurred_at,
        anchorFallbackIso: sourceRow.created_at,
        projectContext: proyekKonteks,
        mode: 'hybrid',
        model: MODEL_KLASIFIER_BAWAAN,
      });

      statusProposalsUntukSimpan = hasilEkstraksi.statusProposals;
      nlpMs = hasilEkstraksi.stats.ms;

      if (!paksaLokal && opsiLapis1 && modeAi !== 'off') {
        modeEkstraksiMeta = 'selective';
        const hasilLapis1 = await jalankanPemeriksaanLapis1({
          db,
          workspaceId: sourceRow.workspace_id,
          encryptionKey: opsiLapis1.encryptionKey,
          allowLocalLlmUrl: opsiLapis1.allowLocalLlmUrl,
          itemsLapis0: hasilEkstraksi.items,
          segmenList: hasilUrai.segments,
          people: daftarOrang,
          participants: hasilUrai.participants,
          tz: tzPemilik,
          anchorIso: anchorIsoSumber,
          projectContext: proyekKonteks,
        });
        itemFinalUntukSimpan = hasilLapis1.items;
        llmMs = hasilLapis1.llmMs;
        jalurHasilMeta = hasilLapis1.usedFallbackToRules
          ? 'fallback_lokal'
          : hasilLapis1.llmCalls > 0
            ? 'lanjutan'
            : 'lokal';
      } else {
        modeEkstraksiMeta = 'off';
        itemFinalUntukSimpan = hasilEkstraksi.items;
        jalurHasilMeta = paksaLokal ? 'bawaan' : 'lokal';
      }
    }

    await db
      .update(sources)
      .set({ progress_step: 'Menyimpan draf hasil ekstraksi dan bukti...' })
      .where(eq(sources.id, sourceRow.id));

    const petaSegmenByIdx = new Map(segmenSaatIni.map((s) => [s.idx, s]));
    const sekarangIso = new Date().toISOString();

    await db.transaction(async (tx) => {
      if (payload.mode === 'reprocess') {
        const mentionMilikSumber = await tx
          .select({ item_id: itemMentions.item_id })
          .from(itemMentions)
          .where(eq(itemMentions.source_id, sourceRow.id));

        const kandidatItemIds = Array.from(new Set(mentionMilikSumber.map((m) => m.item_id)));
        if (kandidatItemIds.length > 0) {
          await tx
            .delete(items)
            .where(and(inArray(items.id, kandidatItemIds), eq(items.review_state, 'draft')));
        }
        await tx
          .delete(itemProposals)
          .where(
            and(eq(itemProposals.source_id, sourceRow.id), eq(itemProposals.status, 'pending')),
          );
      }

      const jumlahItem = itemFinalUntukSimpan.length;
      let nomorBerikutnya = 1;
      if (jumlahItem > 0) {
        const [ws] = await tx
          .update(workspaces)
          .set({ next_item_number: sql`${workspaces.next_item_number} + ${jumlahItem}` })
          .where(eq(workspaces.id, sourceRow.workspace_id))
          .returning({ next_item_number: workspaces.next_item_number });
        nomorBerikutnya = (ws?.next_item_number ?? jumlahItem + 1) - jumlahItem;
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

        const deskripsiItem =
          'description' in item && typeof item.description === 'string'
            ? item.description.trim()
            : '';

        await tx.insert(items).values({
          id: itemId,
          workspace_id: sourceRow.workspace_id,
          project_id: sourceRow.project_id,
          display_number: displayNumber,
          kind: item.kind,
          title: item.title,
          description: deskripsiItem,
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
        });

        drafBaruUntukProposal.push({
          id: itemId,
          title: item.title,
          assigneePersonId,
          assigneeName: candidateName,
          dueAt: item.due?.resolved ? item.due.iso : null,
        });

        for (const bukti of item.evidence) {
          const segRow = petaSegmenByIdx.get(bukti.segmentIdx);
          await tx.insert(itemMentions).values({
            id: crypto.randomUUID(),
            item_id: itemId,
            source_id: sourceRow.id,
            segment_id: segRow?.id ?? null,
            segment_idx: bukti.segmentIdx,
            start_offset: bukti.start,
            end_offset: bukti.end,
            quote: bukti.quote.slice(0, 200),
            created_at: sekarangIso,
          });
        }

        await tx.insert(itemEvents).values({
          id: crypto.randomUUID(),
          item_id: itemId,
          type: 'created',
          actor_label: 'Notula',
          payload: {
            source_id: sourceRow.id,
            tier: item.tier,
          },
          created_at: sekarangIso,
        });
      }

      const itemTerbuka = await tx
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
        );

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
            await tx.insert(itemProposals).values({
              id: crypto.randomUUID(),
              workspace_id: sourceRow.workspace_id,
              project_id: sourceRow.project_id,
              source_id: sourceRow.id,
              draft_item_id: draf.id,
              target_item_id: targetMirip.id,
              proposal_type: 'merge',
              proposed_payload: { draft_title: draf.title },
              score: targetMirip.skor,
              status: 'pending',
              created_at: sekarangIso,
              resolved_at: null,
            });
          }
        }
      }

      if (statusProposalsUntukSimpan.length > 0 && itemTerbuka.length > 0) {
        for (const usulan of statusProposalsUntukSimpan) {
          let targetTerbaik: { id: string; skor: number } | null = null;
          for (const kandidat of itemTerbuka) {
            const skor = kemiripanJudul(usulan.targetHint, kandidat.title);
            if (skor >= 0.4 && (!targetTerbaik || skor > targetTerbaik.skor)) {
              targetTerbaik = { id: kandidat.id, skor };
            }
          }
          if (targetTerbaik) {
            await tx.insert(itemProposals).values({
              id: crypto.randomUUID(),
              workspace_id: sourceRow.workspace_id,
              project_id: sourceRow.project_id,
              source_id: sourceRow.id,
              draft_item_id: null,
              target_item_id: targetTerbaik.id,
              proposal_type: petakanTipeUsulanStatus(usulan.type),
              proposed_payload: {
                new_due_at: usulan.newDue ?? null,
                quote: usulan.evidence[0]?.quote ?? '',
              },
              score: targetTerbaik.skor,
              status: 'pending',
              created_at: sekarangIso,
              resolved_at: null,
            });
          }
        }
      }

      const metaTerbaru: MetaSumberDto = {
        ...meta,
        nlp_ms: nlpMs,
        llm_ms: llmMs,
        modeEkstraksi: modeEkstraksiMeta,
        jalurHasil: jalurHasilMeta,
        ...(alasanFallbackMeta ? { alasanFallback: alasanFallbackMeta } : {}),
      };

      const hapusSegera = sourceRow.retention === 'delete_after_processing';
      if (hapusSegera) {
        await tx.delete(segments).where(eq(segments.source_id, sourceRow.id));
      }

      await tx
        .update(sources)
        .set({
          raw_text: hapusSegera ? null : sourceRow.raw_text,
          meta: metaTerbaru as unknown as Record<string, unknown>,
          status: 'done',
          progress_step: 'Selesai diekstrak',
          error: null,
        })
        .where(eq(sources.id, sourceRow.id));
    });

    if (sourceRow.retention === 'delete_after_processing') {
      try {
        await bersihkanFisikRetensi(pool, koneksiDb.schema);
      } catch {
        // Abaikan bila tidak diizinkan; autovacuum tetap membersihkan dead tuples.
      }
    }
  } catch (err) {
    const pesan = err instanceof Error ? err.message : 'Gagal memproses sumber.';
    await db
      .update(sources)
      .set({
        status: 'failed',
        progress_step: 'Gagal diproses',
        error: pesan.slice(0, 400),
      })
      .where(eq(sources.id, sourceRow.id));
    throw err;
  }
}

export async function jalankanSweepRetention(
  koneksiDb: KoneksiBasisData,
  sekarangIso: string = new Date().toISOString(),
  runVacuum: boolean = true,
): Promise<number> {
  const { db, pool } = koneksiDb;
  const kandidat = await db
    .select({ id: sources.id })
    .from(sources)
    .where(and(inArray(sources.retention, ['7d', '30d']), lte(sources.delete_at, sekarangIso)));

  let disapu = 0;
  await db.transaction(async (tx) => {
    for (const s of kandidat) {
      const terhapus = await tx
        .delete(segments)
        .where(eq(segments.source_id, s.id))
        .returning({ id: segments.id });
      const [sumber] = await tx
        .select({ raw_text: sources.raw_text })
        .from(sources)
        .where(eq(sources.id, s.id))
        .limit(1);
      if (sumber?.raw_text !== null || terhapus.length > 0) {
        await tx.update(sources).set({ raw_text: null }).where(eq(sources.id, s.id));
        disapu += 1;
      }
    }
  });

  if (disapu > 0 && runVacuum) {
    try {
      await bersihkanFisikRetensi(pool, koneksiDb.schema);
    } catch {
      // Abaikan bila koneksi tidak mengizinkan VACUUM eksplisit.
    }
  }

  return disapu;
}

const MASA_TENGGANG_TOKEN_TERPAKAI_MS = 1000 * 60 * 60 * 24 * 7; // 7 hari

export async function jalankanSweepSessions(
  koneksiDb: KoneksiBasisData,
  sekarangIso: string = new Date().toISOString(),
): Promise<number> {
  const resPemilik = await koneksiDb.db
    .delete(sessions)
    .where(lte(sessions.expires_at, sekarangIso))
    .returning({ id: sessions.id });
  const resTamu = await koneksiDb.db
    .delete(guestSessions)
    .where(lte(guestSessions.expires_at, sekarangIso))
    .returning({ id: guestSessions.id });
  const batasAuditIso = new Date(
    new Date(sekarangIso).getTime() - MASA_TENGGANG_TOKEN_TERPAKAI_MS,
  ).toISOString();
  const resAuthTokens = await koneksiDb.db
    .delete(authTokens)
    .where(
      or(
        lte(authTokens.expires_at, sekarangIso),
        and(isNotNull(authTokens.used_at), lte(authTokens.used_at, batasAuditIso)),
      ),
    )
    .returning({ id: authTokens.id });
  return resPemilik.length + resTamu.length + resAuthTokens.length;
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
    await jalankanSweepRetention(koneksiDb, sekarangIso, true);
    return;
  }
  if (job.type === 'sweep_sessions') {
    await jalankanSweepSessions(koneksiDb);
  }
}
