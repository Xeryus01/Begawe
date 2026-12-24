#!/usr/bin/env bash
# Terima dan batal bersamaan, 20 kali. Jalankan setelah scripts/db-test.sh.
set -euo pipefail
export PGPORT=54399 PGHOST=${PGTMP:-/tmp/begawe-pg} PGUSER=postgres PGDATABASE=begawe
S=$(mktemp -d); trap 'rm -rf "$S"; psql -qXc "drop schema if exists t cascade; truncate auth.users cascade; truncate public.orders cascade" >/dev/null 2>&1' EXIT
psql -qX -f supabase/tests/helpers.psql >/dev/null
psql -qXAt >/dev/null <<'Q'
select t.person(1,'Rina'); select t.worker(2,'Sejuk',t.ac(),85000,-2.13,106.139);
Q
for k in $(seq 1 20); do
  psql -qXAtc "select t.order_to($k,'awaiting_provider')" >/dev/null
  (psql -qXAt -c "begin; select t.be(2); select public.respond_order(t.id(1000+$k), true); commit" >"$S/a$k" 2>&1 || true) &
  (psql -qXAt -c "begin; select t.be(1); select public.cancel_order(t.id(1000+$k)); commit" >"$S/b$k" 2>&1 || true) &
  wait
done
psql -qXAt <<'Q' | tee "$S/out"
select 'bukan cancelled: ' || count(*) from public.orders where status <> 'cancelled';
select 'status awal ganda: ' || count(*) from (select order_id, from_status from public.order_events where from_status is not null group by 1, 2 having count(*) > 1) x;
select 'diterima dulu: ' || count(*) from public.order_events where to_status = 'awaiting_payment';
Q
grep -q 'bukan cancelled: 0' "$S/out" && grep -q 'status awal ganda: 0' "$S/out" && echo LULUS
