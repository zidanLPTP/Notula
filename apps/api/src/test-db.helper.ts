import crypto from 'node:crypto';
import pg from 'pg';
import { muatKonfigurasi, type KonfigurasiEnv } from './config/env.js';
import { bukaBasisData, type KoneksiBasisData } from './db/client.js';

export interface KonteksDbUji {
  koneksiDb: KoneksiBasisData;
  env: KonfigurasiEnv;
  bersihkan: () => Promise<void>;
}

export function ambilUrlDbUji(): string {
  return (
    process.env.TEST_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@127.0.0.1:5432/notula_test'
  );
}

export async function siapkanDbUji(
  overrideEnv: Record<string, string | undefined> = {},
): Promise<KonteksDbUji> {
  const schema = `uji_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const databaseUrl = ambilUrlDbUji();

  const env = muatKonfigurasi({
    NODE_ENV: 'test',
    DATABASE_URL: databaseUrl,
    DB_SCHEMA: schema,
    DB_POOL_MAX: '4',
    WORKER_ENABLED: 'false',
    ...overrideEnv,
  });

  const koneksiDb = await bukaBasisData({
    databaseUrl: env.DATABASE_URL,
    poolMax: env.DB_POOL_MAX,
    idleTimeoutMs: env.DB_IDLE_TIMEOUT_MS,
    schema,
  });

  return {
    koneksiDb,
    env,
    bersihkan: async () => {
      await koneksiDb.tutup();
      const admin = new pg.Pool({
        connectionString: databaseUrl,
        max: 1,
        connectionTimeoutMillis: 5000,
      });
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    },
  };
}
