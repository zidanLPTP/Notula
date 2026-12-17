import { and, asc, eq } from 'drizzle-orm';
import type { OrangDto } from '@notula/shared';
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
    display_name: baris.display_name,
    aliases,
    user_id: baris.user_id,
  };
}

export class OrangRepository {
  constructor(private readonly db: BasisDataNotula) {}

  async daftar(workspaceId: string): Promise<OrangDto[]> {
    const baris = await this.db
      .select()
      .from(people)
      .where(eq(people.workspace_id, workspaceId))
      .orderBy(asc(people.display_name));
    return baris.map(petakanOrang);
  }

  async buat(data: OrangDto): Promise<OrangDto> {
    await this.db.insert(people).values({
      id: data.id,
      workspace_id: data.workspace_id,
      display_name: data.display_name,
      aliases: data.aliases,
      user_id: data.user_id,
    });
    return data;
  }

  async perbarui(
    workspaceId: string,
    personId: string,
    pembaruan: { display_name?: string; aliases?: string[] },
  ): Promise<OrangDto | null> {
    const [baris] = await this.db
      .update(people)
      .set({
        ...(pembaruan.display_name !== undefined ? { display_name: pembaruan.display_name } : {}),
        ...(pembaruan.aliases !== undefined ? { aliases: pembaruan.aliases } : {}),
      })
      .where(and(eq(people.id, personId), eq(people.workspace_id, workspaceId)))
      .returning();

    return baris ? petakanOrang(baris) : null;
  }

  async hapus(workspaceId: string, personId: string): Promise<boolean> {
    const [hasil] = await this.db
      .delete(people)
      .where(and(eq(people.id, personId), eq(people.workspace_id, workspaceId)))
      .returning({ id: people.id });
    return Boolean(hasil);
  }
}
