import { Router, type RequestHandler } from 'express';
import { and, asc, eq, gte, isNotNull, isNull, lte } from 'drizzle-orm';
import type pg from 'pg';
import {
  formatNomorTampil,
  skemaQueryCariGlobal,
  skemaQueryKalender,
  type EventKalenderDto,
  type HasilCariGlobalDto,
  type ItemKind,
  type WarnaProyek,
  type WorkState,
} from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { items, people, projects } from '../../db/schema.js';
import type { CacheLruMemori } from '../../infra/cache-lru.js';
import { ambilSesiPemilik } from '../../middleware/auth.js';
import { validasiPayload } from '../../middleware/validate.js';

function bersihkanQueryTsv(mentah: string): string | null {
  const kata = (mentah.toLowerCase().match(/[a-z0-9]{1,40}/g) ?? []).slice(0, 10);
  if (kata.length === 0) return null;
  return kata.map((k) => `${k}:*`).join(' & ');
}

export function buatRouterKalenderDanCari(opsi: {
  db: BasisDataNotula;
  pool: pg.Pool;
  cache: CacheLruMemori;
  wajibAuth: RequestHandler;
}): Router {
  const { db, pool, cache, wajibAuth } = opsi;
  const router = Router();

  router.get('/calendar', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const q = validasiPayload(skemaQueryKalender, req.query);
      const kunciCache = `${sesi.workspaceId}:calendar:${q.project_id ?? 'all'}:${q.from ?? ''}:${q.to ?? ''}`;

      const dariCache = cache.ambil<{ events: EventKalenderDto[] }>(kunciCache);
      if (dariCache) {
        if (req.headers['if-none-match'] === dariCache.etag) {
          res.status(304).end();
          return;
        }
        res.setHeader('ETag', dariCache.etag);
        res.json(dariCache.nilai);
        return;
      }

      const kondisi = [
        eq(items.workspace_id, sesi.workspaceId),
        eq(items.review_state, 'confirmed'),
        isNull(items.canonical_id),
        isNotNull(items.due_at),
        isNull(projects.archived_at),
      ];
      if (q.project_id) kondisi.push(eq(items.project_id, q.project_id));
      if (q.from) kondisi.push(gte(items.due_at, q.from));
      if (q.to) kondisi.push(lte(items.due_at, q.to));

      const rows = await db
        .select({
          id: items.id,
          project_id: items.project_id,
          project_name: projects.name,
          project_color: projects.color,
          display_number: items.display_number,
          kind: items.kind,
          title: items.title,
          work_state: items.work_state,
          assignee_name: people.display_name,
          candidate_assignee_name: items.candidate_assignee_name,
          due_at: items.due_at,
          due_raw: items.due_raw,
        })
        .from(items)
        .innerJoin(projects, eq(items.project_id, projects.id))
        .leftJoin(people, eq(items.assignee_person_id, people.id))
        .where(and(...kondisi))
        .orderBy(asc(items.due_at), asc(items.display_number));

      const events: EventKalenderDto[] = rows
        .filter((r) => r.due_at !== null)
        .map((r) => ({
          id: r.id,
          project_id: r.project_id,
          project_name: r.project_name,
          project_color: r.project_color as WarnaProyek,
          display_number: r.display_number,
          display_code: formatNomorTampil(r.display_number),
          kind: r.kind as ItemKind,
          title: r.title,
          work_state: r.work_state as WorkState,
          assignee_name: r.assignee_name ?? r.candidate_assignee_name ?? null,
          due_at: r.due_at!,
          due_raw: r.due_raw,
        }));

      const hasil = { events };
      const tersimpan = cache.simpan(kunciCache, hasil);
      res.setHeader('ETag', tersimpan.etag);
      res.json(hasil);
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', wajibAuth, async (req, res, next) => {
    try {
      const sesi = ambilSesiPemilik(req);
      const { q } = validasiPayload(skemaQueryCariGlobal, req.query);
      const tsvQuery = bersihkanQueryTsv(q);
      if (!tsvQuery) {
        res.json({ items: [], segments: [] } satisfies HasilCariGlobalDto);
        return;
      }

      const [itemResult, segmentResult] = await Promise.all([
        pool.query<{
          id: string;
          project_id: string;
          project_name: string;
          display_number: number;
          title: string;
          kind: ItemKind;
        }>(
          `
          SELECT i.id, i.project_id, p.name AS project_name, i.display_number, i.title, i.kind
          FROM items i
          INNER JOIN projects p ON p.id = i.project_id
          WHERE i.workspace_id = $1
            AND i.canonical_id IS NULL
            AND p.archived_at IS NULL
            AND i.search_tsv @@ to_tsquery('simple', $2)
          ORDER BY i.updated_at DESC
          LIMIT 12
          `,
          [sesi.workspaceId, tsvQuery],
        ),
        pool.query<HasilCariGlobalDto['segments'][number]>(
          `
          SELECT s.id AS segment_id, s.source_id, src.title AS source_title, src.project_id,
                 p.name AS project_name, s.idx, s.text
          FROM segments s
          INNER JOIN sources src ON src.id = s.source_id
          INNER JOIN projects p ON p.id = src.project_id
          WHERE src.workspace_id = $1
            AND p.archived_at IS NULL
            AND s.search_tsv @@ to_tsquery('simple', $2)
          ORDER BY s.idx ASC
          LIMIT 10
          `,
          [sesi.workspaceId, tsvQuery],
        ),
      ]);

      const hasil: HasilCariGlobalDto = {
        items: itemResult.rows.map((r) => ({
          id: r.id,
          project_id: r.project_id,
          project_name: r.project_name,
          display_code: formatNomorTampil(r.display_number),
          title: r.title,
          kind: r.kind,
        })),
        segments: segmentResult.rows,
      };

      res.json(hasil);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
