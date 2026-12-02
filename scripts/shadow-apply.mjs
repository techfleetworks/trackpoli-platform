// Shadow-apply verification for the production deploy (ADR-0041; closes ADR-0039 KNOWN GAP 2).
//
// WHY: a merge to main auto-applies the pending migrations to PRODUCTION with no human approval (ADR-0039),
// and the pre-merge safety gate is a regex linter (check:migrations), not a parser — it cannot prove a
// migration actually EXECUTES. Before the real `supabase db push` to prod, the deploy boots a REAL local
// Supabase stack (`supabase start`) — which provides the managed `auth` / `extensions` / `storage` schemas
// the migrations depend on (e.g. `references auth.users`, `extensions.citext`, `auth.uid()`) — and applies
// every migration to it with `supabase db reset`. If any migration fails to execute there, the deploy fails
// BEFORE prod is touched (release-deployment-safety: "a migration that locked a table").
//
// We shadow against a real Supabase stack, NOT a bare Postgres: a bare `postgres:15` cannot load prod's
// schema because `supabase db dump` omits the Supabase-managed schemas, so loading it errors on the first
// `auth`/`extensions` reference (caught in fresh-context review before this shipped). We also do NOT stand up
// a throwaway Supabase branch DB as the shadow (the most faithful option) because the standing decision is
// production-only, no staging (ADR-0015). HONEST LIMIT: the local stack proves the migrations EXECUTE on real
// Supabase; it does not reproduce production's specific schema drift or data — that would need a branch DB.
//
// WHAT this script owns: the TESTABLE assertion that the stack actually applied every migration, kept out of
// the untested shell. After `supabase db reset`, `supabase migration list` is parsed and we assert that every
// on-disk migration shows as applied — AND that the parse found something at all (a `migration list` format
// drift that matched nothing must FAIL, not vacuously pass). The parse/assert is PROVEN by
// test/shadow-apply.test.mjs (verifiable-quality-gates); the `supabase` shell runs only on a real stack, so
// the live path is `not-assessed` until the first real deploy.

import { readFileSync, readdirSync } from "node:fs";

/**
 * Parse `supabase migration list` output (an ASCII/box-drawing table with LOCAL | REMOTE | TIME columns)
 * into the two version sets. Tolerant of both `|` and the CLI's box-drawing separators, and of header/rule
 * lines: a row counts only when its LOCAL cell starts with a digit (a migration version).
 * @param {string} text
 * @returns {{local: string[], remote: string[]}}
 */
export function parseMigrationList(text) {
  const local = [];
  const remote = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/│/g, "|").replace(/[─━╌═]+/g, "");
    if (!line.includes("|")) continue;
    const cells = line.split("|").map((c) => c.trim());
    if (/local/i.test(cells[0] ?? "") && /remote/i.test(cells[1] ?? "")) continue; // header
    const l = cells[0] ?? "";
    const r = cells[1] ?? "";
    if (!/^\d/.test(l)) continue; // not a version row
    local.push(l);
    if (/^\d/.test(r)) remote.push(r);
  }
  return { local, remote };
}

/** The ordered local versions not applied on the stack — must be empty after a successful `db reset`. */
export function pendingVersions(local, remote) {
  const applied = new Set(remote);
  return local.filter((v) => !applied.has(v));
}

/** Version prefixes of the migration files on disk (e.g. "001" from "001_profiles_helpers.sql"). */
export function migrationFileVersions(dir) {
  return readdirSync(dir)
    .filter((f) => /^\d.*\.sql$/.test(f))
    .map((f) => f.match(/^(\d+)/)[1])
    .sort();
}

/**
 * Pure verdict: after `supabase db reset`, is every migration applied AND did the parse see anything?
 * @param {{local: string[], remote: string[], fileCount: number}} input
 * @returns {{ok: boolean, reason: string}}
 */
export function assertApplied({ local, remote, fileCount }) {
  // F2 guard: files exist on disk but the parse matched zero migrations -> the `migration list` format
  // likely drifted. Fail loud rather than pass vacuously (an empty `local` would otherwise look "all applied").
  if (fileCount > 0 && local.length === 0) {
    return {
      ok: false,
      reason: `parsed 0 migrations from \`supabase migration list\` but ${fileCount} migration file(s) exist on disk — the list format may have changed; refusing to pass vacuously`,
    };
  }
  // F2b guard (partial vacuous pass): the parse matched SOME rows but not one per on-disk migration. After a
  // full `db reset` the LOCAL column lists every migration, so a count mismatch means rows were dropped (a
  // partial format drift) and some on-disk migration was never verified. Fail rather than pass on the subset.
  if (local.length !== fileCount) {
    return {
      ok: false,
      reason: `parsed ${local.length} migration(s) from \`supabase migration list\` but ${fileCount} migration file(s) exist on disk — counts must match after a full reset; refusing to pass with an unverified migration`,
    };
  }
  const pending = pendingVersions(local, remote);
  if (pending.length > 0) {
    return { ok: false, reason: `${pending.length} migration(s) not applied on the shadow stack: ${pending.join(", ")}` };
  }
  return { ok: true, reason: `all ${local.length} migration(s) applied on the shadow Supabase stack` };
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────
//   --assert-applied --list <migration-list-file> --migrations <migrations-dir>
function parseArgs(argv) {
  const a = { mode: null, list: null, migrations: null };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i];
    if (t === "--assert-applied") a.mode = "assert-applied";
    else if (t === "--list") a.list = rest[++i];
    else if (t === "--migrations") a.migrations = rest[++i];
  }
  return a;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/shadow-apply.mjs")) {
  const args = parseArgs(process.argv);
  if (args.mode === "assert-applied") {
    const { local, remote } = parseMigrationList(readFileSync(args.list, "utf8"));
    const fileCount = migrationFileVersions(args.migrations).length;
    const verdict = assertApplied({ local, remote, fileCount });
    if (verdict.ok) {
      console.error(`shadow-apply verified: ${verdict.reason}.`);
      process.exit(0);
    }
    console.error(`SHADOW-APPLY FAIL: ${verdict.reason}. Aborting before the real production push.`);
    process.exit(1);
  }
  console.error("usage: shadow-apply.mjs --assert-applied --list <migration-list-file> --migrations <migrations-dir>");
  process.exit(2);
}
