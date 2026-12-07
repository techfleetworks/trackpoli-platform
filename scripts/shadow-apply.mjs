// Shadow-apply verification for the production deploy (ADR-0041; hardened by ADR-0047).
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
// the untested shell. After `supabase db reset`, we read `supabase migration list --output-format json` and
// assert that every on-disk migration shows as applied — AND that the parse found something at all (a drift
// that matched nothing must FAIL, not vacuously pass).
//
// WHY JSON, NOT THE TABLE (ADR-0047): this originally parsed the human-facing `supabase migration list`
// table. The Supabase CLI is mid-rewrite (2.x → 3.x → a 4.x line) and reshaped that table's rendering
// (Glamour-rendered markdown with a leading border and backtick-wrapped cells), so the table parser matched
// ZERO of the on-disk migrations and the F2 guard failed every production deploy. The table is a PRESENTATION
// surface the CLI changes for UX; `--output-format json` is the CLI's STABLE automation contract. Verified
// against supabase/cli v3.2.0 source (the pinned CI version): `migration list --output-format json` prints
// `{"migrations":[{"local","remote","time"}, ...],"message":...}` to stdout, where `local`/`remote` is the
// version string or "" when that side is absent; connect/info lines go to stderr. We parse that object.
//
// The parse/assert is PROVEN by test/shadow-apply.test.mjs (verifiable-quality-gates); the `supabase` shell
// runs only on a real stack, so the live path is `not-assessed` until the first real deploy on the pinned CLI.

import { readFileSync, readdirSync } from "node:fs";

/**
 * Parse `supabase migration list --output-format json` stdout into the two version sets.
 *
 * Contract (supabase/cli v3.2.0, verified against source): a JSON object with a top-level `migrations`
 * array of `{ local: string, remote: string, time: string }`; `local`/`remote` carry the version string
 * ("001") or "" when that side is absent (a local-only or remote-only migration). stdout carries only this
 * object (connect/info/warn go to stderr), but we still scan line by line so a stray stdout line cannot
 * break the parse — we take the last JSON value that actually has a `migrations` array.
 * @param {string} text
 * @returns {{local: string[], remote: string[]}}
 */
export function parseMigrationList(text) {
  const migrations = extractMigrations(text);
  const local = [];
  const remote = [];
  for (const row of migrations) {
    if (row && typeof row.local === "string" && row.local.length > 0) local.push(row.local);
    if (row && typeof row.remote === "string" && row.remote.length > 0) remote.push(row.remote);
  }
  return { local, remote };
}

/** Locate the `migrations` array in the CLI JSON output, tolerant of a stray non-JSON stdout line. */
function extractMigrations(text) {
  const str = String(text);
  const candidates = [];
  const whole = tryParseObject(str);
  if (whole) candidates.push(whole);
  for (const line of str.split(/\r?\n/)) {
    const value = tryParseObject(line.trim());
    if (value) candidates.push(value);
  }
  // Last-wins: the result object is the final thing the command writes to stdout.
  for (let i = candidates.length - 1; i >= 0; i--) {
    if (Array.isArray(candidates[i].migrations)) return candidates[i].migrations;
  }
  return [];
}

/** Parse `s` as JSON only when it looks like a JSON object/array; never throws. */
function tryParseObject(s) {
  if (!s || (s[0] !== "{" && s[0] !== "[")) return null;
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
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
 * `fileVersions` are the on-disk migration versions (from `migrationFileVersions`); we match the parsed
 * LOCAL versions against them BY VALUE, not just by count, so a parse that lists the right number of rows
 * for the wrong versions cannot pass (judge-arch L1). Both sides derive from the same migrations dir via the
 * same leading-digit extraction, so a well-formed `db reset` always matches exactly.
 * @param {{local: string[], remote: string[], fileVersions: string[]}} input
 * @returns {{ok: boolean, reason: string}}
 */
export function assertApplied({ local, remote, fileVersions }) {
  const fileCount = fileVersions.length;
  // F2 guard: files exist on disk but the parse matched zero migrations -> the `migration list` output
  // likely drifted. Fail loud rather than pass vacuously (an empty `local` would otherwise look "all applied").
  if (fileCount > 0 && local.length === 0) {
    return {
      ok: false,
      reason: `parsed 0 migrations from \`supabase migration list --output-format json\` but ${fileCount} migration file(s) exist on disk — the output contract may have changed; refusing to pass vacuously`,
    };
  }
  // F2b guard (by value, not just count): the parsed LOCAL versions must be EXACTLY the on-disk migrations.
  // A full `db reset` lists every on-disk migration, so any divergence — a dropped row (partial drift), an
  // extra version, or a different version string — means some on-disk migration went unverified. Fail rather
  // than pass on a mismatched set.
  const localSorted = [...local].sort();
  const filesSorted = [...fileVersions].sort();
  if (localSorted.length !== filesSorted.length || localSorted.some((v, i) => v !== filesSorted[i])) {
    return {
      ok: false,
      reason: `parsed migrations [${localSorted.join(", ")}] do not match the on-disk migrations [${filesSorted.join(", ")}] — refusing to pass with an unverified or mismatched migration`,
    };
  }
  const pending = pendingVersions(local, remote);
  if (pending.length > 0) {
    return { ok: false, reason: `${pending.length} migration(s) not applied on the shadow stack: ${pending.join(", ")}` };
  }
  return { ok: true, reason: `all ${local.length} migration(s) applied on the shadow Supabase stack` };
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────
//   --assert-applied --list <migration-list-json-file> --migrations <migrations-dir>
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
    const fileVersions = migrationFileVersions(args.migrations);
    const verdict = assertApplied({ local, remote, fileVersions });
    if (verdict.ok) {
      console.error(`shadow-apply verified: ${verdict.reason}.`);
      process.exit(0);
    }
    console.error(`SHADOW-APPLY FAIL: ${verdict.reason}. Aborting before the real production push.`);
    process.exit(1);
  }
  console.error("usage: shadow-apply.mjs --assert-applied --list <migration-list-json-file> --migrations <migrations-dir>");
  process.exit(2);
}
