import { and, count, eq, gt, isNull } from 'drizzle-orm';
import type Database from 'better-sqlite3';
import type { BasisDataNotula } from '../../db/client.js';
import { memberships, projects, sessions, users, workspaces } from '../../db/schema.js';
import type { SesiPemilikAktif } from '../../middleware/auth.js';

export class AuthRepository {
  constructor(
    private readonly db: BasisDataNotula,
    private readonly sqlite: Database.Database,
  ) {}

  cariPenggunaDenganEmail(email: string) {
    return this.db.select().from(users).where(eq(users.email, email)).get();
  }

  cariPenggunaDenganId(id: string) {
    return this.db.select().from(users).where(eq(users.id, id)).get();
  }

  buatAkunDanRuangKerja(data: {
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
    const jalankan = this.sqlite.transaction(() => {
      this.db
        .insert(users)
        .values({
          id: data.userId,
          email: data.email,
          password_hash: data.passwordHash,
          name: data.name,
          tz: 'Asia/Jakarta',
          created_at: data.nowIso,
        })
        .run();

      this.db
        .insert(workspaces)
        .values({
          id: data.workspaceId,
          name: `Ruang Kerja ${data.name}`,
          owner_id: data.userId,
          next_item_number: 1,
          created_at: data.nowIso,
        })
        .run();

      this.db
        .insert(memberships)
        .values({
          workspace_id: data.workspaceId,
          user_id: data.userId,
          role: 'owner',
        })
        .run();

      this.db
        .insert(sessions)
        .values({
          id: data.sessionId,
          user_id: data.userId,
          token_hash: data.tokenHash,
          expires_at: data.expiresAt,
          created_at: data.nowIso,
        })
        .run();
    });

    jalankan();
  }

  buatSesi(data: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: string;
    nowIso: string;
  }) {
    this.db
      .insert(sessions)
      .values({
        id: data.id,
        user_id: data.userId,
        token_hash: data.tokenHash,
        expires_at: data.expiresAt,
        created_at: data.nowIso,
      })
      .run();
  }

  hapusSesiDenganId(sessionId: string) {
    this.db.delete(sessions).where(eq(sessions.id, sessionId)).run();
  }

  cariSesiAktifDenganHash(tokenHash: string, nowIso: string): SesiPemilikAktif | null {
    const baris = this.db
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
      .get();

    return baris ?? null;
  }

  ambilProfilLengkap(userId: string, workspaceId: string) {
    const user = this.db.select().from(users).where(eq(users.id, userId)).get();
    const workspace = this.db.select().from(workspaces).where(eq(workspaces.id, workspaceId)).get();
    const jumlahRow = this.db
      .select({ total: count() })
      .from(projects)
      .where(and(eq(projects.workspace_id, workspaceId), isNull(projects.archived_at)))
      .get();

    if (!user || !workspace) return null;

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        tz: user.tz,
        created_at: user.created_at,
      },
      workspace: {
        id: workspace.id,
        name: workspace.name,
        next_item_number: workspace.next_item_number,
        project_count: jumlahRow?.total ?? 0,
      },
    };
  }

  perbaruiProfil(userId: string, pembaruan: { name?: string; tz?: string }) {
    this.db
      .update(users)
      .set(pembaruan)
      .where(eq(users.id, userId))
      .run();
  }
}
