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
#   scripts/apply-ruleset.sh [owner/repo] [ruleset-file]
#     owner/repo    defaults to the current checkout's origin.
#     ruleset-file  a file name under .github/rulesets/ (or a path); defaults to main-protection.json.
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

REPO="${1:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}"
RULESET_FILE="${2:-main-protection.json}"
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

# ---- PREFLIGHT: fail closed, loud, BEFORE any write ----
command -v gh >/dev/null 2>&1 || { echo "::error::gh (GitHub CLI) not found on PATH." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "::error::node not found on PATH (needed for the postflight verify)." >&2; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "::error::gh is not authenticated. Run 'gh auth login' (local) or set GH_TOKEN (CI)." >&2; exit 1; }

LOGIN="$(whoami_login)"
if [ "$(repo_admin)" != "true" ]; then
  echo "::error::'$LOGIN' lacks admin on $REPO, so it cannot write branch-protection rulesets." >&2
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

# Find an existing ruleset with this name (an idempotent upsert keyed on the name).
ID="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id" | head -n1 || true)"

if [ -n "${ID:-}" ]; then
  echo "Updating ruleset '$NAME' (id $ID) on $REPO from $JSON …"
  gh api -X PUT "repos/$REPO/rulesets/$ID" --input "$JSON" >/dev/null
else
  echo "Creating ruleset '$NAME' on $REPO from $JSON …"
  gh api -X POST "repos/$REPO/rulesets" --input "$JSON" >/dev/null
fi

# ---- POSTFLIGHT: prove the live ruleset now equals the committed source of truth ----
# Re-resolve the id (a create has one now) and fetch the FULL live ruleset, then compare. A 2xx from the
# write above is not trusted on its own — a mismatch here fails the run loud (ADR-0043).
LIVE_ID="$(gh api "repos/$REPO/rulesets" --jq ".[] | select(.name==\"$NAME\") | .id" | head -n1 || true)"
[ -n "${LIVE_ID:-}" ] || { echo "::error::applied but no live ruleset named '$NAME' was found on $REPO." >&2; exit 1; }

LIVE_JSON="$(mktemp)"
trap 'rm -f "$LIVE_JSON"' EXIT
gh api "repos/$REPO/rulesets/$LIVE_ID" > "$LIVE_JSON"

node "$ROOT/scripts/ruleset-diff.mjs" --compare "$JSON" "$LIVE_JSON"

echo "VERIFIED — live protection on $REPO now matches $JSON (ruleset '$NAME', id $LIVE_ID)."
echo "Check: gh api repos/$REPO/rulesets --jq '.[].name'"
