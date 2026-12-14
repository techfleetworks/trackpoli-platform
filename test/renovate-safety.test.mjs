// Detection proof for the Renovate config safety gate (ADR-0042, verifiable-quality-gates).
//
// The Renovate service runs only once the app is installed on the repo; what this suite proves is the pure
// decision logic the gate rests on — that `assertRenovateSafe()` actually REJECTS every unsafe shape of the
// config (auto-merging a major, merging without CI, a vacuously-"safe" config that patches nothing) and
// ACCEPTS the real committed renovate.json. Neutralise any one invariant check in assertRenovateSafe() and
// one of these cases flips from fail to pass and the suite goes red.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { assertRenovateSafe } from "../scripts/check-renovate-safety.mjs";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

// A minimal SAFE baseline the mutation cases each break in exactly one way.
function safeConfig() {
  return {
    platformAutomerge: true,
    dependencyDashboard: true,
    vulnerabilityAlerts: { enabled: true, automerge: true },
    packageRules: [
      { matchUpdateTypes: ["patch", "pin", "digest"], automerge: true },
      { matchUpdateTypes: ["major"], automerge: false },
    ],
  };
}

test("the real committed renovate.json passes the safety gate", () => {
  const config = JSON.parse(readFileSync(join(repoRoot, "renovate.json"), "utf8"));
  const v = assertRenovateSafe(config);
  assert.equal(v.ok, true, `expected the committed config to be safe but: ${v.reasons.join("; ")}`);
});

test("the safe baseline passes (sanity: the mutations below each break ONE thing)", () => {
  assert.equal(assertRenovateSafe(safeConfig()).ok, true);
});

test("FAILS when a packageRule auto-merges a MAJOR update", () => {
  const c = safeConfig();
  c.packageRules[1] = { matchUpdateTypes: ["major"], automerge: true };
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /MAJOR/);
});

test("FAILS when a top-level global automerge is set (would merge majors too)", () => {
  const c = safeConfig();
  c.automerge = true;
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /top-level automerge/);
});

test("FAILS when an UNRESTRICTED automerge rule (no matchUpdateTypes) is appended — it would merge majors too (F1)", () => {
  // The real hole a fresh-context review caught: the committed major-false rule is still present (so the
  // defense-in-depth check is satisfied), but a later rule with NO matchUpdateTypes matches EVERY update type,
  // major included, and Renovate's last-rule-wins means majors auto-merge. The gate must catch this.
  const c = safeConfig();
  c.packageRules.push({ matchPackagePatterns: ["*"], automerge: true });
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /MAJOR/);
});

test("FAILS when a matchDepTypes-only automerge rule (no matchUpdateTypes) is present (F1)", () => {
  const c = safeConfig();
  c.packageRules.push({ matchDepTypes: ["dependencies"], automerge: true });
  assert.equal(assertRenovateSafe(c).ok, false);
});

test("FAILS when a mixed matchUpdateTypes array includes major with automerge (F1)", () => {
  const c = safeConfig();
  c.packageRules[0] = { matchUpdateTypes: ["minor", "major"], automerge: true };
  assert.equal(assertRenovateSafe(c).ok, false);
});

test("FAILS when ignoreTests:true is set on a packageRule, not just top-level (F2)", () => {
  const c = safeConfig();
  c.packageRules[0] = { matchUpdateTypes: ["patch"], automerge: true, ignoreTests: true };
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /ignoreTests/);
});

test("FAILS on a non-object config instead of throwing (F5: guard the input shape)", () => {
  assert.equal(assertRenovateSafe(null).ok, false);
  assert.equal(assertRenovateSafe("not-a-config").ok, false);
  assert.equal(assertRenovateSafe([]).ok, false);
});

test("FAILS when there is no explicit major automerge:false rule (defense in depth)", () => {
  const c = safeConfig();
  c.packageRules = [{ matchUpdateTypes: ["patch"], automerge: true }];
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /automerge:false for major/);
});

test("FAILS when platformAutomerge is not true (merge would not wait for required checks)", () => {
  const c = safeConfig();
  c.platformAutomerge = false;
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /platformAutomerge/);
});

test("FAILS when ignoreTests is true (would merge a bump without CI)", () => {
  const c = safeConfig();
  c.ignoreTests = true;
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /ignoreTests/);
});

test("FAILS when vulnerabilityAlerts is missing or disabled", () => {
  const missing = safeConfig();
  delete missing.vulnerabilityAlerts;
  assert.equal(assertRenovateSafe(missing).ok, false);

  const disabled = safeConfig();
  disabled.vulnerabilityAlerts = { enabled: false };
  const v = assertRenovateSafe(disabled);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /vulnerabilityAlerts/);
});

test("FAILS when dependencyDashboard is off (held-back updates become invisible)", () => {
  const c = safeConfig();
  c.dependencyDashboard = false;
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /dependencyDashboard/);
});

test("FAILS a vacuously-safe config: no auto-merge anywhere means the guard patches nothing", () => {
  const c = {
    platformAutomerge: true,
    dependencyDashboard: true,
    vulnerabilityAlerts: { enabled: true },
    packageRules: [{ matchUpdateTypes: ["major"], automerge: false }],
  };
  const v = assertRenovateSafe(c);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /never patch/);
});
