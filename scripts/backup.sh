#!/usr/bin/env bash
set -euo pipefail

# Cadangan aman basis data PostgreSQL beserta rotasi otomatis (7-14 hari).
DB_URL="${DATABASE_URL:-}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
TARGET="${BACKUP_DIR}/notula-${STAMP}.sql.gz"

if [ -z "$DB_URL" ]; then
  echo "DATABASE_URL belum diatur." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Perintah pg_dump tidak ditemukan." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

pg_dump --no-owner --no-acl "$DB_URL" | gzip -f > "$TARGET"
gzip -t "$TARGET"
echo "Cadangan tersimpan: ${TARGET}"

# Hapus cadangan yang lebih lama dari RETENTION_DAYS (bawaan 14 hari).
find "$BACKUP_DIR" -type f -name "notula-*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "Rotasi selesai (retensi ${RETENTION_DAYS} hari)."
