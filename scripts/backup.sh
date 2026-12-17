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
  echo "Perintah pg_dump tidak ditemukan. Pasang postgresql-client versi 16 atau lebih baru." >&2
  exit 1
fi

PG_DUMP_MAJOR="$(pg_dump --version | sed -E 's/.* ([0-9]+)\..*/\1/')"
if [ -n "$PG_DUMP_MAJOR" ] && [ "$PG_DUMP_MAJOR" -lt 16 ] 2>/dev/null; then
  echo "Versi pg_dump ($PG_DUMP_MAJOR) terlalu lama; dibutuhkan PostgreSQL client >= 16." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

pg_dump --no-owner --no-acl "$DB_URL" | gzip -f > "$TARGET"
if [ ! -s "$TARGET" ]; then
  echo "Berkas cadangan kosong atau gagal dibuat: $TARGET" >&2
  rm -f "$TARGET"
  exit 1
fi
gzip -t "$TARGET"
echo "Cadangan tersimpan: ${TARGET}"

# Hapus cadangan yang lebih lama dari RETENTION_DAYS (bawaan 14 hari).
find "$BACKUP_DIR" -type f -name "notula-*.sql.gz" -mtime +"$RETENTION_DAYS" -delete
echo "Rotasi selesai (retensi ${RETENTION_DAYS} hari)."
