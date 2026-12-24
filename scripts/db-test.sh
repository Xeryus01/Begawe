#!/usr/bin/env bash
# Uji database di PostgreSQL biasa (tanpa Docker). Perlu: postgresql-16, postgis, pgtap, pg_cron, pg_prove.
# CI memakai Supabase asli lewat `supabase test db`.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=$(ls -d /usr/lib/postgresql/*/bin | tail -1); DIR=${PGTMP:-/tmp/begawe-pg}; export PGPORT=54399 PGHOST=$DIR PGUSER=postgres
as() { if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else "$@"; fi; }
if ! as "$BIN/pg_ctl" -D "$DIR/data" status >/dev/null 2>&1; then
  mkdir -p "$DIR"; [ "$(id -u)" = 0 ] && chown postgres "$DIR"
  [ -d "$DIR/data" ] || as "$BIN/initdb" -D "$DIR/data" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
  as "$BIN/pg_ctl" -D "$DIR/data" -l "$DIR/log" -w -o "-p $PGPORT -k $DIR -c listen_addresses='' -c shared_preload_libraries=pg_cron -c cron.database_name=begawe -c cron.use_background_workers=on" start >/dev/null
fi
psql -qd postgres -c 'drop database if exists begawe with (force)' -c 'drop role if exists anon' -c 'drop role if exists authenticated' -c 'drop role if exists service_role' -c 'create database begawe' 2>&1 | grep -v NOTICE || true
export PGDATABASE=begawe PGOPTIONS='-c client_min_messages=warning -c timezone=UTC'
run() { psql -qX -v ON_ERROR_STOP=1 -1 -f "$1" >/dev/null; }
run supabase/local/shim.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/seed.sql
pg_prove "${@:-supabase/tests/}" --ext .sql
