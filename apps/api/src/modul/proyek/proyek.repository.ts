import { and, desc, eq, isNull } from 'drizzle-orm';
import type { ProyekDto } from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { projects } from '../../db/schema.js';

export class ProyekRepository {
  constructor(private readonly db: BasisDataNotula) {}

  async daftarAktif(workspaceId: string): Promise<ProyekDto[]> {
    const baris = await this.db
      .select()
      .from(projects)
      .where(and(eq(projects.workspace_id, workspaceId), isNull(projects.archived_at)))
      .orderBy(desc(projects.updated_at));
    return baris as ProyekDto[];
  }

  async cariDenganId(workspaceId: string, projectId: string): Promise<ProyekDto | null> {
    const [baris] = await this.db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .limit(1);

    return (baris as ProyekDto | undefined) ?? null;
  }

  async buat(data: ProyekDto): Promise<ProyekDto> {
    await this.db.insert(projects).values(data);
    return data;
  }

  async perbarui(
    workspaceId: string,
    projectId: string,
    pembaruan: Partial<Omit<ProyekDto, 'id' | 'workspace_id' | 'created_at'>>,
  ): Promise<ProyekDto | null> {
    const [hasil] = await this.db
      .update(projects)
      .set(pembaruan)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .returning();

    return (hasil as ProyekDto | undefined) ?? null;
  }

  async arsipkan(workspaceId: string, projectId: string, waktuArsipIso: string): Promise<boolean> {
    const [hasil] = await this.db
      .update(projects)
      .set({ archived_at: waktuArsipIso, updated_at: waktuArsipIso })
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .returning({ id: projects.id });

    return Boolean(hasil);
  }
}
