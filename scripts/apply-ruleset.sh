#!/usr/bin/env bash
# apply-ruleset.sh — make the live repo's branch protection match a committed ruleset.
#
# Governance-as-code: the JSON files in .github/rulesets/ are the single source of truth for how `main`
# is protected. This script applies ONE of them via the GitHub API so protection is reproducible and
# reviewable in a PR — never hand-clicked in the UI and silently forgotten. Idempotent: it updates the
# ruleset if one with the same name already exists, otherwise creates it.
#
# GitHub composes all active rulesets (their rules are unioned), so protection is intentionally split
# into separately-appliable files — each applied on its own, so one can be rolled out or rolled back
# without touching the others (ADR-0033):
#   - main-protection.json   the full intended protection (PR approval + the core required checks).
#   - e2e-acceptance.json     ONLY the proven full-stack E2E + NFR-P1 lighthouse required checks.
#
#   scripts/apply-ruleset.sh [owner/repo] [ruleset-file] [--check]
#     owner/repo    defaults to the current checkout's origin.
#     ruleset-file  a file name under .github/rulesets/ (or a path); defaults to main-protection.json.
#     --check       DRIFT DETECTOR (guard 4, ADR-0045): run the same preflight and the same
#                   live-vs-committed comparison but NEVER write. Exit 0 = live matches the committed
#                   source of truth; exit 1 = branch protection has drifted (changed out of band, or
#                   the committed file changed without an apply). This is the read-only twin of the
#                   apply: one tool, one comparison path (verify_live_matches), two entry points.
#
#   # apply only the e2e acceptance gates (the narrow ratchet step), leaving main-protection as-is:
#   scripts/apply-ruleset.sh "" e2e-acceptance.json
#
# FAIL-CLOSED, SELF-VERIFYING (ADR-0043). This script used to "succeed" while nothing changed: run by a
# read-only identity, the ruleset PUT was refused with a 403, `set -e` aborted, and an output redirect hid
# the error — the live protection stayed stale with no signal. Three guards now make a silent no-op
# impossible:
#   1. PREFLIGHT — refuse to start unless gh is present, authenticated, AND the authenticated identity has
#      admin on the repo. A non-admin run stops LOUD, naming who is authenticated and that admin is needed,
#      instead of a hidden 403.
#   2. ERR TRAP — any failed step prints the authenticated login + admin flag and says the ruleset was NOT
#      applied, so a failure is always explained, never blank.
#   3. POSTFLIGHT — after applying, re-fetch the LIVE ruleset and assert it equals the committed file
#      (scripts/ruleset-diff.mjs). "It returned 2xx" is not trusted; "the live protection provably matches
#      the source of truth" is. A mismatch fails the run loud.
# In CI the identity is the RULESET_ADMIN_TOKEN in GH_TOKEN (no ambient "active account" to get wrong) and
# this same script runs in .github/workflows/apply-ruleset.yml — the structural fix, so no human's local
# shell is in the path (ADR-0043).
#
# Requires: gh (authenticated with admin on the repo) and node (for the postflight comparison). No jq needed.
set -euo pipefail

PATH="/c/Program Files/GitHub CLI:${PATH}" # no-op on Linux/CI; lets a Windows Git Bash find gh.exe

# --check (dry-run) turns this into the drift DETECTOR (guard 4, ADR-0045): same preflight, same
# comparison, no write. Everything else is positional (owner/repo, ruleset-file), order preserved.
MODE="apply"
ARGS=()
for a in "$@"; do
  case "$a" in
    --check) MODE="check" ;;
    *) ARGS+=("$a") ;;
  esac
done

REPO="${ARGS[0]:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
RULESET_FILE="${ARGS[1]:-main-protection.json}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# A single place to report the authenticated identity, so every failure path can explain itself.
whoami_login() { gh api user --jq '.login' 2>/dev/null || echo "(unknown — not authenticated)"; }
repo_admin() { gh api "repos/$REPO" --jq '.permissions.admin // false' 2>/dev/null || echo "false"; }

on_err() {
  local code=$?
  echo "::error::apply-ruleset FAILED (exit $code) — the live ruleset was NOT changed." >&2
  echo "        authenticated as: $(whoami_login)   admin on $REPO: $(repo_admin)" >&2
  echo "        if admin is false, switch to an admin identity (local: gh auth switch --user <admin>;" >&2
  echo "        CI: set the RULESET_ADMIN_TOKEN secret) and re-run." >&2
  exit "$code"
}
trap on_err ERR

# Fetch the LIVE ruleset named $NAME and assert it equals the committed $JSON via ruleset-diff.
# ONE comparison path, shared by the apply POSTFLIGHT and the --check DRIFT DETECTOR (ADR-0045): a
# missing live ruleset or any drift returns non-zero. Sets VERIFIED_ID for the caller's message. The
# node exit is captured (|| rc=...) so this function never aborts mid-body under `set -e`; the CALLER
# decides what a non-zero return means — loud ERR-trap failure in the apply postflight, a graceful
# "DRIFT DETECTED" in --check (which calls it in an `if` condition).
# Return codes (so the caller can tell a real drift from an infrastructure failure — review F1):
#   0  live matches the committed source of truth
#   1  genuine DRIFT: the ruleset exists but differs, OR it is gone entirely (protection removed)
#   2  INFRASTRUCTURE error: the existing ruleset could not be fetched (network/API blip) — NOT a drift
# A missing-by-name ruleset is treated as drift (return 1): after a passing admin preflight, "no ruleset
# named X" most likely means it was deleted out of band, which is exactly a protection change to alert on.
verify_live_matches() {
  VERIFIED_ID="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id" | head -n1 || true)"
  [ -n "${VERIFIED_ID:-}" ] || { echo "::error::no live ruleset named '$NAME' on $REPO (deleted out of band?)." >&2; return 1; }
  local live rc=0
  live="$(mktemp)"
  if ! gh api "repos/$REPO/rulesets/$VERIFIED_ID" > "$live"; then
    rm -f "$live"
    echo "::error::could not fetch the live ruleset '$NAME' (id $VERIFIED_ID) from $REPO — infrastructure error, not a drift verdict." >&2
    return 2
  fi
  node "$ROOT/scripts/ruleset-diff.mjs" --compare "$JSON" "$live" || rc=$?
  rm -f "$live"
  return "$rc"
}

# ---- PREFLIGHT: fail closed, loud, BEFORE any write ----
command -v gh >/dev/null 2>&1 || { echo "::error::gh (GitHub CLI) not found on PATH." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "::error::node not found on PATH (needed for the postflight verify)." >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "::error::gh is not authenticated. Run 'gh auth login' (local) or set GH_TOKEN (CI)." >&2; exit 1; }

LOGIN="$(whoami_login)"
if [ "$(repo_admin)" != "true" ]; then
  echo "::error::'$LOGIN' lacks admin on $REPO, so it cannot read or write branch-protection rulesets." >&2
  echo "        This is the exact cause of a 'ran but nothing applied' no-op. Use an admin identity:" >&2
  echo "        local  -> gh auth switch --user <admin-account>   then re-run" >&2
  echo "        CI     -> set the RULESET_ADMIN_TOKEN secret (Administration: write)" >&2
  exit 1
fi

# Resolve the ruleset file: an absolute/relative path as given, else a name under .github/rulesets/.
if [ -f "$RULESET_FILE" ]; then
  JSON="$RULESET_FILE"
else
  JSON="$ROOT/.github/rulesets/$RULESET_FILE"
fi

[ -f "$JSON" ] || { echo "::error::ruleset file not found: $JSON" >&2; exit 1; }
# Read the name by FILE PATH (not require(), which treats a bare relative name as a module specifier
# and throws — review F3). Works for an absolute or a relative ruleset path alike.
NAME="$(node -e "const fs=require('fs');process.stdout.write(JSON.parse(fs.readFileSync(process.argv[1],'utf8')).name)" "$JSON")"

# ---- --check: DETECT drift and STOP, never write (guard 4, ADR-0045) ----
# Called before the upsert below, so a drift check cannot fall through to a write. verify_live_matches
# is invoked in an `if` condition, so a drift returns here gracefully instead of tripping the ERR trap.
if [ "$MODE" = "check" ]; then
  echo "Drift check (read-only) for ruleset '$NAME' on $REPO against $JSON …"
  # `|| rc=$?` suppresses set -e for this call so a non-zero return is classified here, not aborted.
  rc=0
  verify_live_matches || rc=$?
  if [ "$rc" -eq 0 ]; then
    echo "NO DRIFT — live protection on $REPO matches committed $JSON (ruleset '$NAME', id ${VERIFIED_ID:-?})."
    exit 0
  elif [ "$rc" -eq 1 ]; then
    echo "::error::DRIFT DETECTED — live branch protection on $REPO does not match committed $JSON (ruleset" >&2
    echo "        '$NAME'). The specific drift is listed above. Branch protection was changed out of band," >&2
    echo "        or the committed ruleset changed without an apply. Re-apply with scripts/apply-ruleset.sh" >&2
    echo "        (or the apply-ruleset workflow), or update the committed file to match an intended change." >&2
    exit 1
  else
    # Infrastructure error (rc>=2): the check could not complete. Fail the run, but do NOT cry drift — a
    # transient fetch failure must not look like someone weakened protection (review F1).
    echo "::error::ruleset drift check could NOT complete for '$NAME' on $REPO (exit $rc) — infrastructure" >&2
    echo "        error, not a drift verdict. See the message above; the live protection was not assessed." >&2
    exit "$rc"
  fi
fi

# Find an existing ruleset with this name (an idempotent upsert keyed on the name).
ID="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id" | head -n1 || true)"

if [ -n "${ID:-}" ]; then
  echo "Updating ruleset '$NAME' (id $ID) on $REPO from $JSON …"
  gh api -X PUT "repos/$REPO/rulesets/$ID" --input "$JSON" >/dev/null
else
  echo "Creating ruleset '$NAME' on $REPO from $JSON …"
  gh api -X POST "repos/$REPO/rulesets" --input "$JSON" >/dev/null
fi

# ---- POSTFLIGHT: prove the live ruleset now equals the committed source of truth (ADR-0043) ----
# A 2xx from the write above is not trusted on its own. verify_live_matches re-fetches the LIVE ruleset
# and compares it; called as a bare statement (not an `if`), so any drift returns non-zero and fires the
# ERR trap — a silent no-op can never read as a successful apply.
verify_live_matches

echo "VERIFIED — live protection on $REPO now matches $JSON (ruleset '$NAME', id $VERIFIED_ID)."
echo "Check: gh api repos/$REPO/rulesets --jq '.[].name'"
