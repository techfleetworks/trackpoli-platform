// Renovate config safety gate (ADR-0042; structural guard 3 — auto dependency patching).
//
// WHY: the pre-merge `check (dependencies)` job runs `npm audit --audit-level=high --omit=dev` — it BLOCKS a
// merge on a high/critical advisory in a shipped dependency but it never FIXES one. On the no-human
// auto-deploy pipeline (ADR-0039) a known-vulnerable or stale dependency just sits there, blocking every
// merge, until a human notices and bumps it by hand (docs/TODO.md literally records an advisory that "blocks
// every merge"). Renovate closes that: it opens the patch PR itself and, once the SAME required CI the
// pipeline already trusts is green, merges it — with majors held back for a human.
//
// WHAT this script owns: the TESTABLE assertion that the committed `renovate.json` keeps its SAFETY
// invariants, kept out of the untested Renovate service. The config is just data until the Renovate app is
// installed on the repo (inert-until-configured, like `deploy-production.yml`), so what we CAN prove now, on
// every PR, is that the config can never silently drift into an UNSAFE shape — auto-merging a breaking major,
// or merging without waiting for CI. The validator is PROVEN by test/renovate-safety.test.mjs
// (verifiable-quality-gates); whether Renovate actually patches is `not-assessed` until the app is enabled.
//
// The four safety invariants (release-deployment-safety: backward-compatible, observable, reversible):
//   1. platformAutomerge:true  — auto-merge goes through GitHub's native auto-merge, which waits for the
//      branch-protection required checks; Renovate never merges ahead of the CI the pipeline trusts.
//   2. ignoreTests must NOT be true — never merge a bump whose tests have not run.
//   3. no MAJOR (and no global) auto-merge, AND an explicit `automerge:false` major rule (defense in depth) —
//      every breaking change gets a human.
//   4. vulnerabilityAlerts enabled + dependencyDashboard on + at least one auto-merge rule — the guard is
//      actually turned on and visible, never a vacuously-"safe" config that patches nothing.

import { readFileSync } from "node:fs";

/** Does this packageRule explicitly list the "major" update type? (for the defense-in-depth false rule) */
function includesMajor(rule) {
  return Array.isArray(rule.matchUpdateTypes) && rule.matchUpdateTypes.includes("major");
}

/**
 * Does this packageRule AUTO-MERGE a major update? A rule auto-merges majors when it enables automerge AND
 * does not restrict itself to a non-major update-type set. Critically, an ABSENT `matchUpdateTypes` matches
 * EVERY update type in Renovate — major included — so an `automerge:true` rule with no `matchUpdateTypes`
 * (e.g. a `matchPackagePatterns:["*"]` or `matchDepTypes`-only rule) is NOT safe. (Caught in fresh-context
 * review: the earlier check only looked for an explicit `["major"]`, so an unrestricted automerge rule slipped
 * past and would merge a breaking bump to prod unreviewed.)
 */
function ruleAutomergesMajor(rule) {
  if (!rule || rule.automerge !== true) return false;
  if (!Array.isArray(rule.matchUpdateTypes)) return true; // no update-type restriction -> includes major
  return rule.matchUpdateTypes.includes("major");
}

/** Is tests-waiting disabled anywhere auto-merge can happen (top level, a rule, or a special block)? */
function ignoreTestsAnywhere(config, rules, va) {
  return (
    config.ignoreTests === true ||
    rules.some((r) => r && r.ignoreTests === true) ||
    (va && typeof va === "object" && va.ignoreTests === true) ||
    (config.lockFileMaintenance && config.lockFileMaintenance.ignoreTests === true)
  );
}

/**
 * Pure verdict: does this Renovate config hold every auto-patching SAFETY invariant?
 * @param {Record<string, unknown>} config  the parsed renovate.json
 * @returns {{ok: boolean, reasons: string[]}}  reasons is empty iff ok
 */
export function assertRenovateSafe(config) {
  // Guard the input shape: a non-object (null, a string, an array) is not a usable config. Fail, don't throw.
  if (!config || typeof config !== "object" || Array.isArray(config)) {
    return { ok: false, reasons: ["renovate.json did not parse to a config object"] };
  }
  const reasons = [];
  const rules = Array.isArray(config.packageRules) ? config.packageRules : [];
  const va = config.vulnerabilityAlerts;

  // (1) Auto-merge must ride GitHub's native auto-merge so it waits for the required status checks.
  if (config.platformAutomerge !== true) {
    reasons.push("platformAutomerge must be true so auto-merge waits for the branch-protection required status checks");
  }

  // (2) Never merge a bump whose tests were skipped — top level, a rule, or a special block.
  if (ignoreTestsAnywhere(config, rules, va)) {
    reasons.push("ignoreTests must not be true anywhere (top level, a packageRule, or a sub-block) — a dependency bump must wait for CI before it can merge");
  }

  // (3) No major (and no global) auto-merge; a major rule must explicitly disable it (defense in depth).
  if (config.automerge === true) {
    reasons.push("top-level automerge:true auto-merges EVERY update type including majors — set automerge per packageRule instead");
  }
  if (rules.some(ruleAutomergesMajor)) {
    reasons.push("a packageRule auto-merges a MAJOR update (an unrestricted automerge rule with no matchUpdateTypes counts) — breaking bumps must never auto-merge");
  }
  if (!rules.some((r) => includesMajor(r) && r.automerge === false)) {
    reasons.push("no packageRule explicitly sets automerge:false for major updates (defense-in-depth against a future unsafe edit)");
  }

  // (4) The guard is actually on and visible, and it patches something.
  if (!va || typeof va !== "object" || va.enabled === false) {
    reasons.push("vulnerabilityAlerts must be enabled so security advisories are raised (and fixed), not just blocked at the audit gate");
  }
  if (config.dependencyDashboard !== true) {
    reasons.push("dependencyDashboard must be true so held-back (e.g. major) updates are visible, not silently dropped");
  }
  const anyAutomerge =
    rules.some((r) => r.automerge === true) ||
    (va && typeof va === "object" && va.automerge === true) ||
    (config.lockFileMaintenance && config.lockFileMaintenance.automerge === true);
  if (!anyAutomerge) {
    reasons.push("no auto-merge rule is enabled anywhere — the guard would open PRs but never patch, defeating its purpose");
  }

  return { ok: reasons.length === 0, reasons };
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────
//   --check <renovate.json>
function parseArgs(argv) {
  const a = { mode: null, file: null };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    const t = rest[i];
    if (t === "--check") {
      a.mode = "check";
      a.file = rest[++i];
    }
  }
  return a;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/check-renovate-safety.mjs")) {
  const args = parseArgs(process.argv);
  if (args.mode === "check" && args.file) {
    let raw;
    try {
      raw = readFileSync(args.file, "utf8");
    } catch (err) {
      // A missing/unreadable renovate.json where one was expected is a failure, not a pass. Fail loud and say so.
      console.error(`RENOVATE-SAFETY FAIL: cannot read ${args.file} (${err.code || err.message}).`);
      process.exit(1);
    }
    let config;
    try {
      config = JSON.parse(raw);
    } catch (err) {
      // A renovate.json that is not valid JSON is itself a failure: Renovate would reject it and run with no
      // config at all (its on-boarding default), silently dropping every safety rule. Fail loud.
      console.error(`RENOVATE-SAFETY FAIL: ${args.file} is not valid JSON (${err.message}).`);
      process.exit(1);
    }
    // assertRenovateSafe guards a non-object config (null/string/array) itself, returning ok:false — no throw.
    const verdict = assertRenovateSafe(config);
    if (verdict.ok) {
      console.error(`renovate-safety verified: ${args.file} holds every auto-patching safety invariant.`);
      process.exit(0);
    }
    console.error(`RENOVATE-SAFETY FAIL (${args.file}):\n - ${verdict.reasons.join("\n - ")}`);
    process.exit(1);
  }
  console.error("usage: check-renovate-safety.mjs --check <renovate.json>");
  process.exit(2);
}
