// Detection proof for the shadow-apply verification helper (ADR-0041, hardened ADR-0047;
// verifiable-quality-gates).
//
// The `supabase start`/`db reset` shell runs only on a real stack; what this suite proves is the pure
// decision logic the gate rests on: parsing `supabase migration list --output-format json` and asserting
// every migration is applied — including the F2 guard (a parse that matched NOTHING while files exist must
// FAIL, not pass vacuously). Neutralise either half of assertApplied(), or the JSON parse, and one of these
// cases flips and the suite fails.
//
// The fixtures are the EXACT JSON contract of supabase/cli v3.2.0 (the pinned CI version), verified against
// source: `migration list --output-format json` writes `{"migrations":[{"local","remote","time"}, ...],
// "message":...}` to stdout, where `local`/`remote` is the version string or "" when that side is absent.
// A regression fixture reproduces the real failure that motivated ADR-0047 (the old Glamour-rendered table,
// which this JSON parser must NOT be fooled by — it has no `migrations` array, so it parses to zero and the
// F2 guard fails loud).
//
// LIMIT: the fixtures stand in for the live CLI, so this proves the parser + verdict logic, not that the real
// pinned CLI emits exactly this. That live path is `observed` on the first real deploy, documented in ADR-0047.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseMigrationList, pendingVersions, migrationFileVersions, assertApplied } from "../scripts/shadow-apply.mjs";

// All applied after a successful reset: every row has both local and remote set. Exact v3.2.0 JSON shape,
// including the top-level `message` and a `target` field (withCommandTarget adds it), and the stderr
// "Connecting to..." line is NOT present because it is written to stderr, not this (stdout) stream.
const JSON_ALL_APPLIED = JSON.stringify({
  migrations: [
    { local: "001", remote: "001", time: "001" },
    { local: "002", remote: "002", time: "002" },
  ],
  message: "Migrations listed",
  target: { kind: "remote" },
});

// One migration present locally but NOT applied on the stack (a partial/failed reset): its remote is "".
const JSON_ONE_PENDING = JSON.stringify({
  migrations: [
    { local: "001", remote: "001", time: "001" },
    { local: "002", remote: "", time: "002" },
  ],
  message: "Migrations listed",
});

// The OLD Glamour-rendered markdown table (what the CLI now prints in text mode and what broke the deploy).
// The JSON parser must find NO `migrations` array here -> zero parsed -> F2 fails loud (not a vacuous pass).
const OLD_GLAMOUR_TABLE = `
  Connecting to local database...
┃ Local ┃ Remote ┃ Time (UTC) ┃
┃───────┃────────┃────────────┃
┃ 001   ┃ 001    ┃ 001        ┃
┃ 002   ┃ 002    ┃ 002        ┃
`;

test("parseMigrationList reads the JSON contract into local + remote sets", () => {
  const { local, remote } = parseMigrationList(JSON_ALL_APPLIED);
  assert.deepEqual(local, ["001", "002"]);
  assert.deepEqual(remote, ["001", "002"]);
});

test("parseMigrationList treats an empty remote cell as not-applied (local set, remote omitted)", () => {
  const { local, remote } = parseMigrationList(JSON_ONE_PENDING);
  assert.deepEqual(local, ["001", "002"]);
  assert.deepEqual(remote, ["001"]); // 002 has remote "" -> not in the applied set
});

test("parseMigrationList tolerates a stray stdout line before the JSON object", () => {
  const withNoise = `some unexpected stdout line\n${JSON_ALL_APPLIED}\n`;
  const { local, remote } = parseMigrationList(withNoise);
  assert.deepEqual(local, ["001", "002"]);
  assert.deepEqual(remote, ["001", "002"]);
});

test("parseMigrationList finds NO migrations in the old Glamour table (regression for ADR-0047)", () => {
  const { local, remote } = parseMigrationList(OLD_GLAMOUR_TABLE);
  assert.deepEqual(local, []);
  assert.deepEqual(remote, []);
});

test("parseMigrationList returns empty on malformed JSON (fails safe, not a throw)", () => {
  const { local, remote } = parseMigrationList("{ this is not json");
  assert.deepEqual(local, []);
  assert.deepEqual(remote, []);
});

test("pendingVersions returns the local versions not yet applied", () => {
  assert.deepEqual(pendingVersions(["001", "002"], ["001"]), ["002"]);
  assert.deepEqual(pendingVersions(["001", "002"], ["001", "002"]), []);
});

test("assertApplied passes when every migration is applied", () => {
  const { local, remote } = parseMigrationList(JSON_ALL_APPLIED);
  const v = assertApplied({ local, remote, fileVersions: ["001", "002"] });
  assert.equal(v.ok, true);
});

test("assertApplied fails (detects a partial reset) when a migration is not applied", () => {
  const { local, remote } = parseMigrationList(JSON_ONE_PENDING);
  const v = assertApplied({ local, remote, fileVersions: ["001", "002"] });
  assert.equal(v.ok, false);
  assert.match(v.reason, /not applied/);
  assert.match(v.reason, /002/);
});

test("assertApplied FAILS when the parser matched nothing but files exist (F2: no vacuous pass)", () => {
  // The old Glamour table (or any contract drift) parses to nothing. With files on disk, this must fail
  // rather than look like "all applied" — the exact bug ADR-0047 fixes.
  const { local, remote } = parseMigrationList(OLD_GLAMOUR_TABLE);
  const v = assertApplied({ local, remote, fileVersions: ["001", "002", "003", "004", "005", "006", "007", "008", "009", "010", "011", "012"] });
  assert.equal(v.ok, false);
  assert.match(v.reason, /parsed 0 migrations/);
});

test("assertApplied passes with zero files and zero parsed (a genuinely empty repo)", () => {
  const v = assertApplied({ local: [], remote: [], fileVersions: [] });
  assert.equal(v.ok, true);
});

test("assertApplied FAILS on a PARTIAL parse — fewer rows than files, all applied (F2b: no partial vacuous pass)", () => {
  // The parse matched SOME rows (so the total-miss F2 guard does not fire) but not one per on-disk migration,
  // and every matched row is applied. Without the value check this would pass while an unreported migration
  // is never verified. It must fail.
  const v = assertApplied({ local: ["001"], remote: ["001"], fileVersions: ["001", "002"] });
  assert.equal(v.ok, false);
  assert.match(v.reason, /do not match the on-disk migrations/);
});

test("assertApplied FAILS when the parsed versions differ from the on-disk migrations by VALUE (judge-arch L1)", () => {
  // Right count (2 == 2) and every parsed row is applied, but the versions are not the on-disk ones ("099"
  // instead of "002"), so migration "002" was never verified. A count-only check would pass; the value match
  // must fail.
  const v = assertApplied({ local: ["001", "099"], remote: ["001", "099"], fileVersions: ["001", "002"] });
  assert.equal(v.ok, false);
  assert.match(v.reason, /do not match the on-disk migrations/);
});

test("migrationFileVersions reads the numeric version prefixes of *.sql files", () => {
  const dir = mkdtempSync(join(tmpdir(), "shadow-mig-"));
  try {
    writeFileSync(join(dir, "001_a.sql"), "");
    writeFileSync(join(dir, "002_b.sql"), "");
    writeFileSync(join(dir, "README.md"), ""); // ignored
    assert.deepEqual(migrationFileVersions(dir), ["001", "002"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
