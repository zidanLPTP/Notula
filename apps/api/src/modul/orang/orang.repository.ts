import { and, asc, eq } from 'drizzle-orm';
import type { OrangDto } from '@notula/shared';
import type { BasisDataNotula } from '../../db/client.js';
import { people } from '../../db/schema.js';

function petakanOrang(baris: typeof people.$inferSelect): OrangDto {
  let aliases: string[] = [];
  try {
    const hasil: unknown = JSON.parse(baris.aliases);
    if (Array.isArray(hasil)) {
      aliases = hasil.filter((x): x is string => typeof x === 'string');
    }
  } catch {
    aliases = [];
  }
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

  daftar(workspaceId: string): OrangDto[] {
    return this.db
      .select()
      .from(people)
      .where(eq(people.workspace_id, workspaceId))
      .orderBy(asc(people.display_name))
      .all()
      .map(petakanOrang);
  }

  buat(data: OrangDto): OrangDto {
    this.db
      .insert(people)
      .values({
        id: data.id,
        workspace_id: data.workspace_id,
        display_name: data.display_name,
        aliases: JSON.stringify(data.aliases),
        user_id: data.user_id,
      })
      .run();
    return data;
  }

  perbarui(
    workspaceId: string,
    personId: string,
    pembaruan: { display_name?: string; aliases?: string[] },
  ): OrangDto | null {
    const baris = this.db
      .update(people)
      .set({
        ...(pembaruan.display_name !== undefined ? { display_name: pembaruan.display_name } : {}),
        ...(pembaruan.aliases !== undefined ? { aliases: JSON.stringify(pembaruan.aliases) } : {}),
      })
      .where(and(eq(people.id, personId), eq(people.workspace_id, workspaceId)))
      .returning()
      .get();

    return baris ? petakanOrang(baris) : null;
  }

  hapus(workspaceId: string, personId: string): boolean {
    const hasil = this.db
      .delete(people)
      .where(and(eq(people.id, personId), eq(people.workspace_id, workspaceId)))
      .returning({ id: people.id })
      .get();
    return Boolean(hasil);
  }
}
