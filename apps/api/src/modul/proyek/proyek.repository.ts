import { and, desc, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import type { ProyekDto } from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { projectDocuments, projects, shareLinks, sources } from '../../db/schema.js';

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

  async daftarArsip(workspaceId: string): Promise<ProyekDto[]> {
    const baris = await this.db
      .select()
      .from(projects)
      .where(and(eq(projects.workspace_id, workspaceId), isNotNull(projects.archived_at)))
      .orderBy(desc(projects.archived_at));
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

  async pulihkan(workspaceId: string, projectId: string, waktuIso: string): Promise<ProyekDto | null> {
    const [hasil] = await this.db
      .update(projects)
      .set({ archived_at: null, updated_at: waktuIso })
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNotNull(projects.archived_at),
        ),
      )
      .returning();

    return (hasil as ProyekDto | undefined) ?? null;
  }

  async hapusPermanen(
    workspaceId: string,
    projectId: string,
  ): Promise<{ terhapus: boolean; storagePaths: Array<string | null> }> {
    return this.db.transaction(async (tx) => {
      const dokProyek = await tx
        .select({ storagePath: projectDocuments.storage_path })
        .from(projectDocuments)
        .where(
          and(
            eq(projectDocuments.project_id, projectId),
            eq(projectDocuments.workspace_id, workspaceId),
          ),
        );

      const sumberProyek = await tx
        .select({ id: sources.id })
        .from(sources)
        .where(and(eq(sources.project_id, projectId), eq(sources.workspace_id, workspaceId)));
      const daftarSumberId = sumberProyek.map((s) => s.id);

      const kondisiTautan =
        daftarSumberId.length > 0
          ? or(
              and(eq(shareLinks.target_type, 'project'), eq(shareLinks.target_id, projectId)),
              and(
                eq(shareLinks.target_type, 'source'),
                inArray(shareLinks.target_id, daftarSumberId),
              ),
            )
          : and(eq(shareLinks.target_type, 'project'), eq(shareLinks.target_id, projectId));

      await tx
        .delete(shareLinks)
        .where(and(eq(shareLinks.workspace_id, workspaceId), kondisiTautan));

      const [hasil] = await tx
        .delete(projects)
        .where(and(eq(projects.id, projectId), eq(projects.workspace_id, workspaceId)))
        .returning({ id: projects.id });

      return {
        terhapus: Boolean(hasil),
        storagePaths: hasil ? dokProyek.map((d) => d.storagePath) : [],
      };
    });
  }
}
