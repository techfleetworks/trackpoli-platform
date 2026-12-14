#!/usr/bin/env node
// ruleset-diff.mjs — prove a just-applied live ruleset actually matches the committed one.
//
// WHY THIS EXISTS (ADR-0043): `apply-ruleset.sh` kept "succeeding" while the live branch
// protection never changed — a non-admin identity's PUT was refused with a 403, `set -e`
// aborted, and the output redirect hid the error. A write that returns without an error is
// NOT proof the protection is in place. This module is the postflight that turns "it ran"
// into "the live ruleset provably equals the committed source of truth, or the run fails loud".
//
// Pure logic in a module, thin CLI wrapper (decisions.md). `diffRuleset` takes two plain
// ruleset objects (the committed JSON and what `gh api .../rulesets/{id}` returns) and lists
// every concrete drift; the CLI only reads the two files and maps the verdict to an exit code.
// It reads nothing about HTTP, gh, or the network — the shell owns fetching; this owns the
// comparison, so it is unit-testable without a live repo (test/ruleset-diff.test.mjs).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The required status-check contexts a ruleset enforces, as a Set (order-independent).
function requiredChecks(ruleset) {
  const out = new Set();
  const rules = Array.isArray(ruleset?.rules) ? ruleset.rules : [];
  for (const r of rules) {
    if (r?.type !== "required_status_checks") continue;
    const checks = r?.parameters?.required_status_checks;
    if (!Array.isArray(checks)) continue;
    for (const c of checks) {
      // GitHub returns objects { context, integration_id? }; committed files use the same shape.
      const ctx = typeof c === "string" ? c : c?.context;
      if (typeof ctx === "string" && ctx.length > 0) out.add(ctx);
    }
  }
  return out;
}

// The parameters object of the first rule of a given type ({} when the rule is absent).
function ruleParams(ruleset, type) {
  const rules = Array.isArray(ruleset?.rules) ? ruleset.rules : [];
  const rule = rules.find((r) => r?.type === type);
  return rule && rule.parameters && typeof rule.parameters === "object" ? rule.parameters : {};
}

// The set of rule types the ruleset declares (deletion, non_fast_forward, required_status_checks …).
function ruleTypes(ruleset) {
  const out = new Set();
  const rules = Array.isArray(ruleset?.rules) ? ruleset.rules : [];
  for (const r of rules) if (typeof r?.type === "string") out.add(r.type);
  return out;
}

// The bypass actors as canonical strings. An EXTRA actor on the live side weakens protection the
// committed file does not grant, so this is compared bidirectionally (unlike a mere field default).
function bypassActors(ruleset) {
  const out = new Set();
  const arr = Array.isArray(ruleset?.bypass_actors) ? ruleset.bypass_actors : [];
  for (const a of arr) out.add(`${a?.actor_type}:${a?.actor_id}:${a?.bypass_mode}`);
  return out;
}

// Compare a committed ruleset against the live one GitHub returns.
// Returns { matches: boolean, reasons: string[] } — reasons names every concrete drift, so a
// mismatch is actionable, not just "they differ". Fails CLOSED: a non-object input is a drift,
// never a silent pass (a malformed live payload must not read as "matches").
export function diffRuleset(committed, live) {
  if (!committed || typeof committed !== "object")
    return { matches: false, reasons: ["committed ruleset is not an object"] };
  if (!live || typeof live !== "object")
    return { matches: false, reasons: ["live ruleset is not an object"] };

  const reasons = [];

  // Enforcement must be active on the live ruleset if the committed one asks for it.
  if (committed.enforcement && committed.enforcement !== live.enforcement)
    reasons.push(`enforcement: committed=${committed.enforcement} live=${live.enforcement ?? "(none)"}`);

  // Required status-check contexts — bidirectional (a missing one is an un-applied gate; an extra one
  // is live drift). This is the set that catches the recurring 21-vs-27 silent no-op.
  const cChecks = requiredChecks(committed);
  const lChecks = requiredChecks(live);
  for (const ctx of cChecks)
    if (!lChecks.has(ctx)) reasons.push(`required check missing from live ruleset: ${ctx}`);
  for (const ctx of lChecks)
    if (!cChecks.has(ctx)) reasons.push(`live ruleset has a required check not in committed: ${ctx}`);

  // strict ("require branches to be up to date") must match if committed sets it.
  const cRsc = ruleParams(committed, "required_status_checks");
  const lRsc = ruleParams(live, "required_status_checks");
  if (
    "strict_required_status_checks_policy" in cRsc &&
    cRsc.strict_required_status_checks_policy !== lRsc.strict_required_status_checks_policy
  )
    reasons.push(
      `strict_required_status_checks_policy: committed=${cRsc.strict_required_status_checks_policy} live=${lRsc.strict_required_status_checks_policy}`,
    );

  // Every pull_request parameter the committed file declares (approvals count AND the review
  // sub-flags: code-owner review, last-push approval, stale-dismissal, thread resolution) must match
  // live. Keyed on the committed params, so a live-only default is not flagged, but a weakened flag is.
  const cPr = ruleParams(committed, "pull_request");
  const lPr = ruleParams(live, "pull_request");
  for (const [k, v] of Object.entries(cPr))
    if (JSON.stringify(lPr[k]) !== JSON.stringify(v))
      reasons.push(`pull_request.${k}: committed=${JSON.stringify(v)} live=${JSON.stringify(lPr[k])}`);

  // Rule types present — bidirectional (a dropped type is missing protection; an extra live type is drift).
  const cTypes = ruleTypes(committed);
  const lTypes = ruleTypes(live);
  for (const t of cTypes) if (!lTypes.has(t)) reasons.push(`rule type missing from live ruleset: ${t}`);
  for (const t of lTypes) if (!cTypes.has(t)) reasons.push(`live ruleset has a rule type not in committed: ${t}`);

  // Bypass actors — bidirectional (an extra live bypass actor lets someone skip protection the
  // committed source does not grant; a missing one is drift the other way).
  const cBypass = bypassActors(committed);
  const lBypass = bypassActors(live);
  for (const a of cBypass) if (!lBypass.has(a)) reasons.push(`bypass actor missing from live ruleset: ${a}`);
  for (const a of lBypass) if (!cBypass.has(a)) reasons.push(`live ruleset has a bypass actor not in committed: ${a}`);

  return { matches: reasons.length === 0, reasons };
}

// ---- thin CLI: node ruleset-diff.mjs --compare <committedFile> <liveFile> ----
// Reads both JSON files and exits 0 when the live ruleset matches the committed one, 1 on any
// drift or unreadable/invalid input (fail closed), 2 on a usage error.
function readJson(path, label) {
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch (e) {
    console.error(`RULESET-DIFF FAIL: cannot read ${label} ${path} (${e.code || e.message})`);
    process.exit(1);
  }
  try {
    return JSON.parse(raw);
  } catch {
    console.error(`RULESET-DIFF FAIL: ${label} ${path} is not valid JSON`);
    process.exit(1);
  }
}

function main(argv) {
  const i = argv.indexOf("--compare");
  if (i === -1 || !argv[i + 1] || !argv[i + 2]) {
    console.error("usage: ruleset-diff.mjs --compare <committedFile> <liveFile>");
    process.exit(2);
  }
  const committed = readJson(argv[i + 1], "committed");
  const live = readJson(argv[i + 2], "live");
  const { matches, reasons } = diffRuleset(committed, live);
  if (matches) {
    console.log("RULESET-DIFF OK: live ruleset matches the committed source of truth.");
    process.exit(0);
  }
  console.error("RULESET-DIFF FAIL: live branch protection does not match the committed ruleset:");
  for (const r of reasons) console.error(`  - ${r}`);
  process.exit(1);
}

// Run as a CLI only when invoked directly (not when imported by the test). fileURLToPath
// normalises the Windows drive-letter/slash casing so the comparison is reliable cross-platform.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2));
}
