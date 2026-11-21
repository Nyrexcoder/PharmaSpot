#!/bin/sh
# Run from the directory containing docker-compose.yml on the Linux server.
set -eu
umask 077
backup_dir="${BACKUP_DIR:-./backups}"
mkdir -p "$backup_dir"
backup_file="$backup_dir/pharma-one-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
raw_file="$(mktemp "$backup_dir/.pharma-dump-XXXXXX")"
trap 'rm -f "$raw_file"' EXIT INT TERM
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysqldump --user="$MYSQL_USER" --single-transaction --no-tablespaces --skip-lock-tables --set-gtid-purged=OFF "$MYSQL_DATABASE"' > "$raw_file"
gzip -c "$raw_file" > "$backup_file"
gzip -t "$backup_file"
printf 'Database backup written: %s\n' "$backup_file"
# Copy this dump off-server. Back up APP_KEY, the signing identity and named
# storage/download volumes separately; a SQL dump cannot restore those files.
