import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import * as skema from './schema.js';

// Pastikan TIMESTAMPTZ (OID 1184) selalu dikembalikan sebagai string ISO-8601 UTC.
pg.types.setTypeParser(1184, (nilai: string) => new Date(nilai).toISOString());

export type BasisDataNotula = NodePgDatabase<typeof skema>;

export interface OpsiBasisData {
  databaseUrl: string;
  poolMax?: number;
  idleTimeoutMs?: number;
  schema?: string;
  ssl?: boolean;
  sslCa?: string;
}

export function buatOpsiSslPg(cfg: {
  ssl?: boolean;
  sslCa?: string;
}): pg.PoolConfig['ssl'] {
  if (!cfg.ssl) {
    return undefined;
  }
  const caBersih = cfg.sslCa?.trim();
  if (caBersih) {
    return {
      rejectUnauthorized: true,
      ca: caBersih.replaceAll(String.raw`\n`, '\n'),
    };
  }
  return { rejectUnauthorized: true };
}

export interface KoneksiBasisData {
  pool: pg.Pool;
  db: BasisDataNotula;
  schema: string;
  tutup: () => Promise<void>;
}

const FOLDER_INI = path.dirname(fileURLToPath(import.meta.url));
const FOLDER_MIGRASI = path.join(FOLDER_INI, 'migrations');

function validasiNamaSchema(nama: string): string {
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(nama)) {
    throw new Error(`Nama schema PostgreSQL tidak valid: ${nama}`);
  }
  return nama;
}

export async function bukaBasisData(
  masukan: string | OpsiBasisData,
): Promise<KoneksiBasisData> {
  const opsi: OpsiBasisData =
    typeof masukan === 'string' ? { databaseUrl: masukan } : masukan;
  const schema = opsi.schema ? validasiNamaSchema(opsi.schema) : 'public';

  const ssl = buatOpsiSslPg({ ssl: opsi.ssl, sslCa: opsi.sslCa });

  if (schema !== 'public') {
    const adminPool = new pg.Pool({
      connectionString: opsi.databaseUrl,
      max: 1,
      connectionTimeoutMillis: 5000,
      ...(ssl ? { ssl } : {}),
    });
    try {
      await adminPool.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    } finally {
      await adminPool.end();
    }
  }

  const pool = new pg.Pool({
    connectionString: opsi.databaseUrl,
    max: opsi.poolMax ?? 10,
    idleTimeoutMillis: opsi.idleTimeoutMs ?? 30_000,
    connectionTimeoutMillis: 5_000,
    options: schema === 'public' ? '-c timezone=UTC' : `-c search_path=${schema},public -c timezone=UTC`,
    ...(ssl ? { ssl } : {}),
  });

  const db = drizzle(pool, { schema: skema });
  await migrate(db, {
    migrationsFolder: FOLDER_MIGRASI,
    migrationsSchema: schema === 'public' ? 'drizzle' : schema,
  });

  return {
    pool,
    db,
    schema,
    tutup: async () => {
      await pool.end();
    },
  };
}

/**
 * Membersihkan dead tuples MVCC pada tabel target di luar blok transaksi
 * setelah penghapusan data mentah (AC-07).
 */
export async function bersihkanFisikRetensi(
  pool: pg.Pool,
  schema: string = 'public',
  tabel: readonly ('segments' | 'sources' | 'items')[] = ['segments', 'sources'],
): Promise<void> {
  const sc = validasiNamaSchema(schema);
  const daftarTabel = tabel.map((t) => `"${sc}"."${t}"`).join(', ');
  await pool.query(`VACUUM (ANALYZE) ${daftarTabel}`);
}
