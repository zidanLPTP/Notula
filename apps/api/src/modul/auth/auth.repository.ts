import { and, count, desc, eq, gt, isNull, ne } from 'drizzle-orm';
import type pg from 'pg';
import { bersihkanFisikRetensi, type BasisDataNotula } from '../../db/client.js';
import {
  authTokens,
  itemMentions,
  items,
  labelSamples,
  memberships,
  people,
  projectDocuments,
  projects,
  sessions,
  shareLinks,
  sources,
  users,
  workspaces,
} from '../../db/schema.js';
import type { SesiPemilikAktif } from '../../middleware/auth.js';

export class AuthRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly pool: pg.Pool,
    private readonly schema: string = 'public',
  ) {}

  async cariPenggunaDenganEmail(email: string) {
    const [baris] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return baris;
  }

  async cariPenggunaDenganId(id: string) {
    const [baris] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return baris;
  }

  async buatAkunDanRuangKerja(data: {
    userId: string;
    workspaceId: string;
    sessionId: string;
    name: string;
    email: string;
    passwordHash: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }) {
    await this.db.transaction(async (tx) => {
      await tx.insert(users).values({
        id: data.userId,
        email: data.email,
        password_hash: data.passwordHash,
        name: data.name,
        tz: 'Asia/Jakarta',
        created_at: data.nowIso,
      });

      await tx.insert(workspaces).values({
        id: data.workspaceId,
        name: `Ruang Kerja ${data.name}`,
        owner_id: data.userId,
        next_item_number: 1,
        created_at: data.nowIso,
      });

      await tx.insert(memberships).values({
        workspace_id: data.workspaceId,
        user_id: data.userId,
        role: 'owner',
      });

      await tx.insert(sessions).values({
        id: data.sessionId,
        user_id: data.userId,
        token_hash: data.tokenHash,
        expires_at: data.expiresAt,
        created_at: data.nowIso,
      });
    });
  }

  async buatSesi(data: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }) {
    await this.db.insert(sessions).values({
      id: data.id,
      user_id: data.userId,
      token_hash: data.tokenHash,
      expires_at: data.expiresAt,
      created_at: data.nowIso,
    });
  }

  async hapusSesiDenganId(sessionId: string) {
    await this.db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async cariSesiAktifDenganHash(tokenHash: string, nowIso: string): Promise<SesiPemilikAktif | null> {
    const [baris] = await this.db
      .select({
        sessionId: sessions.id,
        userId: users.id,
        workspaceId: workspaces.id,
        email: users.email,
        name: users.name,
        tz: users.tz,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.user_id, users.id))
      .innerJoin(memberships, eq(memberships.user_id, users.id))
      .innerJoin(workspaces, eq(memberships.workspace_id, workspaces.id))
      .where(and(eq(sessions.token_hash, tokenHash), gt(sessions.expires_at, nowIso)))
      .limit(1);

    return baris ?? null;
  }

  async ambilProfilLengkap(userId: string, workspaceId: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId)).limit(1);
    const [workspace] = await this.db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    const [jumlahRow] = await this.db
      .select({ total: count() })
      .from(projects)
      .where(and(eq(projects.workspace_id, workspaceId), isNull(projects.archived_at)));

    if (!user || !workspace) return null;

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        tz: user.tz,
        emailVerified: Boolean(user.email_verified_at),
        created_at: user.created_at,
      },
      workspace: {
        id: workspace.id,
        name: workspace.name,
        next_item_number: workspace.next_item_number,
        project_count: Number(jumlahRow?.total ?? 0),
      },
    };
  }

  async perbaruiProfil(userId: string, pembaruan: { name?: string; tz?: string }) {
    await this.db.update(users).set(pembaruan).where(eq(users.id, userId));
  }

  async eksporDataAkun(userId: string, workspaceId: string) {
    const [user] = await this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        tz: users.tz,
        created_at: users.created_at,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const [workspace] = await this.db
      .select()
      .from(workspaces)
      .where(eq(workspaces.id, workspaceId))
      .limit(1);
    const daftarProyek = await this.db
      .select()
      .from(projects)
      .where(eq(projects.workspace_id, workspaceId));
    const daftarOrang = await this.db
      .select()
      .from(people)
      .where(eq(people.workspace_id, workspaceId));
    const daftarSumber = await this.db
      .select()
      .from(sources)
      .where(eq(sources.workspace_id, workspaceId));
    const daftarItem = await this.db
      .select()
      .from(items)
      .where(eq(items.workspace_id, workspaceId));
    const daftarTautan = await this.db
      .select({
        id: shareLinks.id,
        target_type: shareLinks.target_type,
        target_id: shareLinks.target_id,
        permission: shareLinks.permission,
        include_raw_text: shareLinks.include_raw_text,
        revoked_at: shareLinks.revoked_at,
        created_at: shareLinks.created_at,
      })
      .from(shareLinks)
      .where(eq(shareLinks.workspace_id, workspaceId));
    const daftarSampel = await this.db
      .select()
      .from(labelSamples)
      .where(eq(labelSamples.workspace_id, workspaceId));
    const [jumlahKutipan] = await this.db
      .select({ total: count() })
      .from(itemMentions)
      .innerJoin(items, eq(itemMentions.item_id, items.id))
      .where(eq(items.workspace_id, workspaceId));

    return {
      exported_at: new Date().toISOString(),
      user: user ?? null,
      workspace: workspace ?? null,
      projects: daftarProyek,
      people: daftarOrang,
      sources: daftarSumber,
      items: daftarItem,
      share_links: daftarTautan,
      label_samples: daftarSampel,
      item_mentions_count: Number(jumlahKutipan?.total ?? 0),
    };
  }

  async hapusAkun(userId: string): Promise<Array<string | null>> {
    const dokUser = await this.db
      .select({ storagePath: projectDocuments.storage_path })
      .from(projectDocuments)
      .innerJoin(workspaces, eq(projectDocuments.workspace_id, workspaces.id))
      .where(eq(workspaces.owner_id, userId));

    await this.db.delete(users).where(eq(users.id, userId));
    try {
      await bersihkanFisikRetensi(this.pool, this.schema, ['segments', 'sources', 'items']);
    } catch {
      // Abaikan bila tidak diizinkan pada koneksi pool terbatas.
    }
    return dokUser.map((d) => d.storagePath);
  }

  async ambilWaktuTokenTerbaru(
    userId: string,
    type: 'verify_email' | 'reset_password',
  ): Promise<string | null> {
    const [baris] = await this.db
      .select({ createdAt: authTokens.created_at })
      .from(authTokens)
      .where(and(eq(authTokens.user_id, userId), eq(authTokens.type, type)))
      .orderBy(desc(authTokens.created_at))
      .limit(1);
    return baris?.createdAt ?? null;
  }

  async terbitkanTokenAuth(data: {
    id: string;
    userId: string;
    type: 'verify_email' | 'reset_password';
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }) {
    await this.db.transaction(async (tx) => {
      await tx
        .update(authTokens)
        .set({ used_at: data.nowIso })
        .where(
          and(
            eq(authTokens.user_id, data.userId),
            eq(authTokens.type, data.type),
            isNull(authTokens.used_at),
          ),
        );

      await tx.insert(authTokens).values({
        id: data.id,
        user_id: data.userId,
        type: data.type,
        token_hash: data.tokenHash,
        expires_at: data.expiresAt,
        used_at: null,
        created_at: data.nowIso,
      });
    });
  }

  async konsumsiTokenAuthAtomik(
    tokenHash: string,
    type: 'verify_email' | 'reset_password',
    nowIso: string,
  ): Promise<{ userId: string } | null> {
    const [baris] = await this.db
      .update(authTokens)
      .set({ used_at: nowIso })
      .where(
        and(
          eq(authTokens.token_hash, tokenHash),
          eq(authTokens.type, type),
          isNull(authTokens.used_at),
          gt(authTokens.expires_at, nowIso),
        ),
      )
      .returning({ userId: authTokens.user_id });

    return baris ?? null;
  }

  async tandaiEmailTerverifikasi(userId: string, nowIso: string) {
    await this.db
      .update(users)
      .set({ email_verified_at: nowIso })
      .where(and(eq(users.id, userId), isNull(users.email_verified_at)));
  }

  async perbaruiSandiDanCabutSesi(userId: string, passwordHash: string) {
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ password_hash: passwordHash }).where(eq(users.id, userId));
      await tx.delete(sessions).where(eq(sessions.user_id, userId));
    });
  }

  async perbaruiSandi(userId: string, passwordHash: string) {
    await this.db.update(users).set({ password_hash: passwordHash }).where(eq(users.id, userId));
  }

  async perbaruiSandiDanCabutSesiLain(
    userId: string,
    passwordHash: string,
    keepSessionId: string | null,
  ) {
    await this.db.transaction(async (tx) => {
      await tx.update(users).set({ password_hash: passwordHash }).where(eq(users.id, userId));
      if (keepSessionId) {
        await tx
          .delete(sessions)
          .where(and(eq(sessions.user_id, userId), ne(sessions.id, keepSessionId)));
      } else {
        await tx.delete(sessions).where(eq(sessions.user_id, userId));
      }
    });
  }
}
