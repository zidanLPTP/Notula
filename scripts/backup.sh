#!/usr/bin/env bash
set -euo pipefail

# Cadangan aman basis data SQLite mode WAL beserta rotasi otomatis (7-14 hari).
DB_PATH="${DATABASE_PATH:-/app/data/notula.db}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="${BACKUP_DIR}/notula-${STAMP}.db"

if [ ! -f "$DB_PATH" ]; then
  echo "Basis data tidak ditemukan di: $DB_PATH" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_PATH" ".timeout 5000" ".backup '${TARGET}'"
  sqlite3 "$TARGET" "PRAGMA quick_check;" | grep -qx "ok"
else
  node -e "
    const Database = require('better-sqlite3');
    const db = new Database(process.argv[1], { readonly: true });
    db.backup(process.argv[2]).then(() => {
      const check = new Database(process.argv[2], { readonly: true });
      const row = check.pragma('quick_check', { simple: true });
      check.close();
      db.close();
      if (row !== 'ok') process.exit(1);
    }).catch((err) => { console.error(err); process.exit(1); });
  " "$DB_PATH" "$TARGET"
fi

gzip -f "$TARGET"
echo "Cadangan tersimpan: ${TARGET}.gz"

# Hapus cadangan yang lebih lama dari RETENTION_DAYS (bawaan 14 hari).
find "$BACKUP_DIR" -type f -name "notula-*.db.gz" -mtime +"$RETENTION_DAYS" -delete
echo "Rotasi selesai (retensi ${RETENTION_DAYS} hari)."
