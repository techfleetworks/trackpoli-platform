#!/usr/bin/env bash
# Two sealing jobs run at the same moment over the same unsealed entries.
# Expectation: every entry is sealed exactly once, the numbering is contiguous with no duplicate, and the chain verifies.
# Usage: DB_URL=... ./concurrent_seal_race.sh   Disposable local database only (it adds entries and seals them).
set -euo pipefail
DB_URL="${DB_URL:?set DB_URL}"
P="psql $DB_URL -v ON_ERROR_STOP=0 -qtA"
$P -c "select public.log_event(null, 'race.test', 'system', null, 'entry ' || g) from generate_series(1, 300) g;" >/dev/null
before=$($P -c "select count(*) from public.activity_events where chain_seq is null")
SVC="set local role service_role; select set_config('request.jwt.claims', '{\"role\":\"service_role\"}', true);"
a=$(mktemp); b=$(mktemp)
$P -c "begin; $SVC select 'sealed:' || public.audit_seal(); select pg_sleep(1); commit;" >"$a" 2>&1 &
$P -c "begin; $SVC select 'sealed:' || public.audit_seal(); select pg_sleep(1); commit;" >"$b" 2>&1 &
wait
unsealed=$($P -c "select count(*) from public.activity_events where chain_seq is null")
dupes=$($P -c "select count(*) from (select chain_seq from public.activity_events where chain_seq is not null group by 1 having count(*) > 1) d")
contig=$($P -c "select (max(chain_seq) - min(chain_seq) + 1 = count(chain_seq)) from public.activity_events")
ok=$($P -c "select ok from public.audit_verify()")
total=$(cat "$a" "$b" | grep -o 'sealed:[0-9]*' | cut -d: -f2 | paste -sd+ | bc)
want="$before"
errors=$(cat "$a" "$b" | grep -ci "error" || true)
if [ "$unsealed" = "0" ] && [ "$dupes" = "0" ] && [ "$contig" = "t" ] && [ "$ok" = "t" ] && [ "$total" = "$want" ] && [ "$errors" = "0" ]; then echo "ok: sealed once each, chain verifies"; exit 0; fi
echo "FAIL: unsealed=$unsealed dupes=$dupes contiguous=$contig verify=$ok sealed_total=$total unsealed_before=$want errors=$errors"; cat "$a" "$b"; exit 1
