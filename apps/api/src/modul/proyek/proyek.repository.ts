import { and, desc, eq, isNull } from 'drizzle-orm';
import type { ProyekDto } from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { projects } from '../../db/schema.js';

export class ProyekRepository {
  constructor(private readonly db: BasisDataNotula) {}

  daftarAktif(workspaceId: string): ProyekDto[] {
    return this.db
      .select()
      .from(projects)
      .where(and(eq(projects.workspace_id, workspaceId), isNull(projects.archived_at)))
      .orderBy(desc(projects.updated_at))
      .all() as ProyekDto[];
  }

  cariDenganId(workspaceId: string, projectId: string): ProyekDto | null {
    const baris = this.db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .get();

    return (baris as ProyekDto | undefined) ?? null;
  }

  buat(data: ProyekDto): ProyekDto {
    this.db.insert(projects).values(data).run();
    return data;
  }

  perbarui(
    workspaceId: string,
    projectId: string,
    pembaruan: Partial<Omit<ProyekDto, 'id' | 'workspace_id' | 'created_at'>>,
  ): ProyekDto | null {
    const hasil = this.db
      .update(projects)
      .set(pembaruan)
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .returning()
      .get();

    return (hasil as ProyekDto | undefined) ?? null;
  }

  arsipkan(workspaceId: string, projectId: string, waktuArsipIso: string): boolean {
    const hasil = this.db
      .update(projects)
      .set({ archived_at: waktuArsipIso, updated_at: waktuArsipIso })
      .where(
        and(
          eq(projects.id, projectId),
          eq(projects.workspace_id, workspaceId),
          isNull(projects.archived_at),
        ),
      )
      .returning({ id: projects.id })
      .get();

    return Boolean(hasil);
  }
}
