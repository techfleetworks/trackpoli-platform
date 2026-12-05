#!/usr/bin/env bash
# ci-supabase-start.sh — bring up the local Supabase stack in CI, resilient to the transient
# "address already in use" port-bind flake in `supabase start`.
#
# WHY (the recurring failure this removes):
#   `supabase start` on shared CI runners intermittently dies with, e.g.
#       failed to bind host port 0.0.0.0:54322/tcp: address already in use
#   The CLI occasionally leaves a half-started container holding one of its FIXED ports
#   (54321-54324, see supabase/config.toml) after an internal health-check retry, then the real
#   bind fails and it rolls the whole stack back ("Starting database..." -> "Stopping containers..."
#   -> bind error). The job then fails on a flake that has nothing to do with the change under test.
#   This recurs across PRs and across every workflow that boots Supabase (e2e, database, deploy).
#
# WHY ONE OWNER (not an inline fix per job):
#   Five workflow steps start Supabase the same way (e2e.yml x2, database.yml x2,
#   deploy-production.yml x1). Healing the flake inline in one of them leaves the other four to
#   recur, and five copies of start-logic drift. This script is the SINGLE owner of "how CI starts
#   Supabase": every workflow calls `bash scripts/ci-supabase-start.sh` instead of its own
#   `supabase start`, so the heal lives in one place and cannot diverge between jobs.
#
# WHAT:
#   Start from a GUARANTEED-CLEAN slate (stop any leftover stack first, ignoring the "not running"
#   case), then `supabase start`. On failure, tear the stack down and retry, up to ATTEMPTS times
#   (default 3; override with SUPABASE_START_ATTEMPTS). A transient bind race clears on a clean
#   retry. The retry is BOUNDED: after ATTEMPTS failures it stops, tears down, and exits non-zero so
#   the job fails LOUD — a reproducible start failure is a real problem, not a flake, and must not be
#   retried into a hang or hidden.
#
# HONEST LIMIT (release-deployment-safety / skeptical-audit):
#   This cannot make a Docker port race *impossible* — it makes a SINGLE transient bind failure
#   self-heal instead of failing the run. A persistent/reproducible start failure still fails the
#   job, by design. Evidence state: the retry/clean-slate/bound behaviour is `proven` by
#   test/ci-supabase-start.test.mjs (a stubbed `supabase` that fails N times then succeeds); the real
#   flake's disappearance in production CI is `observed` over subsequent runs, not provable up front.
#
#   The retry is deliberately CAUSE-AGNOSTIC (it retries any non-zero start, not only the bind-race
#   signature) so a change to the CLI's error wording cannot silently stop the heal. The cost: a
#   deterministic start failure (e.g. on the deploy shadow gate) boots up to ATTEMPTS times before it
#   fails — bounded, and the real cause is always printed above the final "not a transient flake"
#   line, so the signal is delayed, never hidden. `supabase db reset` runs OUTSIDE this launcher, so a
#   broken migration still fails loud on its own and is never masked by the start retry.
set -euo pipefail

ATTEMPTS="${SUPABASE_START_ATTEMPTS:-3}"
RETRY_SLEEP="${SUPABASE_START_RETRY_SLEEP:-5}"

# Idempotent teardown: clears any leftover containers holding a fixed port before we try to bind.
# `supabase stop` exits non-zero when nothing is running, which is not an error here — tolerate it.
cleanup() { supabase stop --no-backup >/dev/null 2>&1 || true; }

attempt=1
while true; do
  cleanup # clean slate every attempt: no stale container may hold 54321-54324 when we bind
  # `if ... ; then` suppresses `set -e` for this one command so a failed start is handled here,
  # not aborted — the whole point is to decide what a non-zero start means (retry vs. fail loud).
  if supabase start; then
    echo "ci-supabase-start: supabase start succeeded (attempt ${attempt}/${ATTEMPTS})."
    exit 0
  fi
  if [ "${attempt}" -ge "${ATTEMPTS}" ]; then
    echo "::error::ci-supabase-start: supabase start failed ${ATTEMPTS} times — not a transient flake." >&2
    echo "        See the supabase output above for the real cause; the stack was torn down." >&2
    cleanup
    exit 1
  fi
  echo "::warning::ci-supabase-start: supabase start failed (attempt ${attempt}/${ATTEMPTS}) — cleaning up and retrying in ${RETRY_SLEEP}s…" >&2
  attempt=$((attempt + 1))
  sleep "${RETRY_SLEEP}"
done
