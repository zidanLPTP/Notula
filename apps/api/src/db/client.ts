import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import * as skema from './schema.js';

export type BasisDataNotula = BetterSQLite3Database<typeof skema>;

export interface KoneksiBasisData {
  sqlite: Database.Database;
  db: BasisDataNotula;
  tutup: () => void;
}

const FOLDER_INI = path.dirname(fileURLToPath(import.meta.url));
const FOLDER_MIGRASI = path.join(FOLDER_INI, 'migrations');

export function bukaBasisData(lokasiBerkas: string): KoneksiBasisData {
  if (lokasiBerkas !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(lokasiBerkas)), { recursive: true });
  }

  const sqlite = new Database(lokasiBerkas);
  // Pragma keamanan, keutuhan relasi, dan pembersihan fisik penghapusan data.
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  sqlite.pragma('secure_delete = ON');

  const db = drizzle(sqlite, { schema: skema });
  migrate(db, { migrationsFolder: FOLDER_MIGRASI });

  return {
    sqlite,
    db,
    tutup: () => {
      try {
        sqlite.pragma('wal_checkpoint(TRUNCATE)');
      } catch {
        // Abaikan bila DB :memory: atau sudah tertutup.
      }
      if (sqlite.open) {
        sqlite.close();
      }
    },
  };
}
