#!/usr/bin/env bash
# Two administrators save the same Party at the same version at the same moment.
# Expectation: exactly one save succeeds, the other is refused with version_conflict, and the record is at version 2.
# Usage: DB_URL=... ./concurrent_save_race.sh    Needs the seed loaded. It leaves one test Party behind, so use a disposable
# local database (supabase db reset clears it).
set -euo pipefail
DB_URL="${DB_URL:?set DB_URL}"
P="psql $DB_URL -v ON_ERROR_STOP=0 -qtA"
ABE='{"sub":"00000000-0000-4000-8000-0000000000b1","role":"authenticated","aal":"aal2"}'
BEA='{"sub":"00000000-0000-4000-8000-0000000000b2","role":"authenticated","aal":"aal2"}'
as() { echo "begin; set local role authenticated; select set_config('request.jwt.claims', '$1', true);"; }
ID=$($P -c "$(as "$ABE") select public.create_party('{\"name\":\"Race Party\"}'); commit;" | grep -E '^[0-9a-f-]{36}$')
a=$(mktemp); b=$(mktemp)
# each session holds its transaction open for a second after saving, so the second has to wait for the first
$P -c "$(as "$ABE") select 'saved:' || public.save_record('$ID', 1, '{\"ideology\":\"from abe\"}'); select pg_sleep(1); commit;" >"$a" 2>&1 &
$P -c "$(as "$BEA") select 'saved:' || public.save_record('$ID', 1, '{\"ideology\":\"from bea\"}'); select pg_sleep(1); commit;" >"$b" 2>&1 &
wait
saved=$(cat "$a" "$b" | grep -c 'saved:2' || true)
refused=$(cat "$a" "$b" | grep -c 'version_conflict' || true)
version=$($P -c "select version from public.records where id = '$ID'")
if [ "$saved" = "1" ] && [ "$refused" = "1" ] && [ "$version" = "2" ]; then echo "ok: one save won, one was refused"; exit 0; fi
echo "FAIL: saved=$saved refused=$refused version=$version"; cat "$a" "$b"; exit 1
