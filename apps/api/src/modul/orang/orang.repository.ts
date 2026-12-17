import { and, asc, eq } from 'drizzle-orm';
import { bersihkanNamaOrang, type OrangDto } from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { bacaJsonKolom } from '../../db/json-kolom.js';
import { people } from '../../db/schema.js';

function petakanOrang(baris: typeof people.$inferSelect): OrangDto {
  const rawAliases = bacaJsonKolom<unknown>(baris.aliases, []);
  const aliases = Array.isArray(rawAliases)
    ? rawAliases.filter((x): x is string => typeof x === 'string')
    : [];

  return {
    id: baris.id,
    workspace_id: baris.workspace_id,
    project_id: baris.project_id,
    display_name: baris.display_name,
    aliases,
    user_id: baris.user_id,
  };
}

export class OrangRepository {
  constructor(private readonly db: BasisDataNotula) {}

  async daftar(workspaceId: string, projectId: string): Promise<OrangDto[]> {
    const baris = await this.db
      .select()
      .from(people)
      .where(and(eq(people.workspace_id, workspaceId), eq(people.project_id, projectId)))
      .orderBy(asc(people.display_name));
    return baris.map(petakanOrang);
  }

  async cariKonflikNama(
    workspaceId: string,
    projectId: string,
    kandidatNama: string,
    kecualikanPersonId?: string,
  ): Promise<OrangDto | null> {
    const target = bersihkanNamaOrang(kandidatNama).toLowerCase();
    if (!target) return null;

    const semua = await this.daftar(workspaceId, projectId);
    for (const org of semua) {
      if (kecualikanPersonId && org.id === kecualikanPersonId) continue;
      if (bersihkanNamaOrang(org.display_name).toLowerCase() === target) {
        return org;
      }
      if (org.aliases.some((a) => bersihkanNamaOrang(a).toLowerCase() === target)) {
        return org;
      }
    }
    return null;
  }

  async buat(data: OrangDto): Promise<OrangDto> {
    await this.db.insert(people).values({
      id: data.id,
      workspace_id: data.workspace_id,
      project_id: data.project_id,
      display_name: data.display_name,
      aliases: data.aliases,
      user_id: data.user_id,
    });
    return data;
  }

  async perbarui(
    workspaceId: string,
    projectId: string,
    personId: string,
    pembaruan: { display_name?: string; aliases?: string[] },
  ): Promise<OrangDto | null> {
    const [baris] = await this.db
      .update(people)
      .set({
        ...(pembaruan.display_name !== undefined ? { display_name: pembaruan.display_name } : {}),
        ...(pembaruan.aliases !== undefined ? { aliases: pembaruan.aliases } : {}),
      })
      .where(
        and(
          eq(people.id, personId),
          eq(people.workspace_id, workspaceId),
          eq(people.project_id, projectId),
        ),
      )
      .returning();

    return baris ? petakanOrang(baris) : null;
  }

  async hapus(workspaceId: string, projectId: string, personId: string): Promise<boolean> {
    const [hasil] = await this.db
      .delete(people)
      .where(
        and(
          eq(people.id, personId),
          eq(people.workspace_id, workspaceId),
          eq(people.project_id, projectId),
        ),
      )
      .returning({ id: people.id });
    return Boolean(hasil);
  }
}
