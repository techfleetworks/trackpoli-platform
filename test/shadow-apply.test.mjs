// Detection proof for the shadow-apply verification helper (ADR-0041, verifiable-quality-gates).
//
// The `supabase start`/`db reset` shell runs only on a real stack; what this suite proves is the pure
// decision logic the gate rests on: parsing `supabase migration list` and asserting every migration is
// applied — including the F2 guard (a parse that matched NOTHING while files exist must FAIL, not pass
// vacuously). Neutralise either half of assertApplied() and one of these cases flips and the suite fails.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseMigrationList, pendingVersions, migrationFileVersions, assertApplied } from "../scripts/shadow-apply.mjs";

// Box-drawing format (what the CLI prints on a TTY-ish runner): all applied after a successful reset.
const BOX_ALL_APPLIED = `
         LOCAL      │        REMOTE     │     TIME (UTC)
  ─────────────────┼───────────────────┼──────────────────────
         20240101   │        20240101   │  2024-01-01 00:00:00
         20240102   │        20240102   │  2024-01-02 00:00:00
`;

// Plain-pipe format with one migration NOT applied (a partial reset).
const PIPE_ONE_PENDING = `
  LOCAL    | REMOTE   | TIME (UTC)
  20240101 | 20240101 | 2024-01-01
  20240102 |          |
`;

test("parseMigrationList reads the box-drawing table into local + remote sets", () => {
  const { local, remote } = parseMigrationList(BOX_ALL_APPLIED);
  assert.deepEqual(local, ["20240101", "20240102"]);
  assert.deepEqual(remote, ["20240101", "20240102"]);
});

test("parseMigrationList reads the plain-pipe table and ignores the header/rule", () => {
  const { local, remote } = parseMigrationList(PIPE_ONE_PENDING);
  assert.deepEqual(local, ["20240101", "20240102"]);
  assert.deepEqual(remote, ["20240101"]);
});

test("pendingVersions returns the local versions not yet applied", () => {
  assert.deepEqual(pendingVersions(["20240101", "20240102"], ["20240101"]), ["20240102"]);
  assert.deepEqual(pendingVersions(["20240101", "20240102"], ["20240101", "20240102"]), []);
});

test("assertApplied passes when every migration is applied", () => {
  const { local, remote } = parseMigrationList(BOX_ALL_APPLIED);
  const v = assertApplied({ local, remote, fileCount: 2 });
  assert.equal(v.ok, true);
});

test("assertApplied fails (detects a partial reset) when a migration is not applied", () => {
  const { local, remote } = parseMigrationList(PIPE_ONE_PENDING);
  const v = assertApplied({ local, remote, fileCount: 2 });
  assert.equal(v.ok, false);
  assert.match(v.reason, /not applied/);
  assert.match(v.reason, /20240102/);
});

test("assertApplied FAILS when the parser matched nothing but files exist (F2: no vacuous pass)", () => {
  // A `migration list` whose format drifted so no row matched -> local/remote empty. With files on disk,
  // this must fail rather than look like "all applied".
  const v = assertApplied({ local: [], remote: [], fileCount: 12 });
  assert.equal(v.ok, false);
  assert.match(v.reason, /parsed 0 migrations/);
});

test("assertApplied passes with zero files and zero parsed (a genuinely empty repo)", () => {
  const v = assertApplied({ local: [], remote: [], fileCount: 0 });
  assert.equal(v.ok, true);
});

test("assertApplied FAILS on a PARTIAL parse — fewer rows than files, all applied (F2b: no partial vacuous pass)", () => {
  // The parse matched SOME rows (so the total-miss F2 guard does not fire) but not one per on-disk migration,
  // and every matched row is applied. Without the count check this would pass while an unreported migration
  // is never verified. It must fail.
  const v = assertApplied({ local: ["20240101"], remote: ["20240101"], fileCount: 2 });
  assert.equal(v.ok, false);
  assert.match(v.reason, /counts must match/);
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
