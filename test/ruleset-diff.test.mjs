// Discriminating test for scripts/ruleset-diff.mjs (verifiable-quality-gates).
//
// ruleset-diff is the postflight that proves a just-applied live ruleset equals the committed
// source of truth (ADR-0043). A gate that cannot tell "applied" from "silently not applied" is
// theatre, so this is a MUTATION suite: a baseline live ruleset that matches the committed one,
// then one break per invariant (a missing check, an extra check, fewer approvals, enforcement
// off, a dropped rule type, a non-object payload). Neutralising any comparison in diffRuleset
// flips one of these from FAIL to the baseline's PASS and the suite goes red.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { diffRuleset } from "../scripts/ruleset-diff.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..");

// A committed-shaped ruleset with two required checks, 0 approvals, active enforcement, and the
// structural rules the real file carries. Each mutation below breaks exactly one fact.
function committed() {
  return {
    name: "main-protection",
    enforcement: "active",
    rules: [
      { type: "deletion" },
      { type: "non_fast_forward" },
      {
        type: "pull_request",
        parameters: {
          required_approving_review_count: 0,
          required_review_thread_resolution: true,
          require_code_owner_review: false,
        },
      },
      {
        type: "required_status_checks",
        parameters: {
          strict_required_status_checks_policy: true,
          required_status_checks: [{ context: "lint" }, { context: "typecheck" }],
        },
      },
    ],
    bypass_actors: [{ actor_id: 5, actor_type: "RepositoryRole", bypass_mode: "always" }],
  };
}

// The live ruleset GitHub returns after a correct apply: a deep clone of committed().
function liveMatching() {
  return JSON.parse(JSON.stringify(committed()));
}

test("baseline: a live ruleset equal to committed MATCHES", () => {
  const { matches, reasons } = diffRuleset(committed(), liveMatching());
  assert.equal(matches, true, reasons.join("; "));
  assert.deepEqual(reasons, []);
});

test("FAILS when the live ruleset is MISSING a required check (the silent-non-apply case)", () => {
  const live = liveMatching();
  live.rules.find((r) => r.type === "required_status_checks").parameters.required_status_checks = [
    { context: "lint" },
  ];
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("typecheck")));
});

test("FAILS when the live ruleset has an EXTRA required check not in committed", () => {
  const live = liveMatching();
  live.rules
    .find((r) => r.type === "required_status_checks")
    .parameters.required_status_checks.push({ context: "rogue-check" });
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("rogue-check")));
});

test("FAILS when live required approvals differ from committed", () => {
  const live = liveMatching();
  live.rules.find((r) => r.type === "pull_request").parameters.required_approving_review_count = 1;
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("required_approving_review_count")));
});

test("FAILS when a pull_request review sub-flag is weakened on live (F1)", () => {
  const live = liveMatching();
  // Committed requires thread resolution; live has it off — a real protection the old check missed.
  live.rules.find((r) => r.type === "pull_request").parameters.required_review_thread_resolution = false;
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("required_review_thread_resolution")));
});

test("FAILS when strict_required_status_checks_policy is off on live (F1)", () => {
  const live = liveMatching();
  live.rules.find((r) => r.type === "required_status_checks").parameters.strict_required_status_checks_policy = false;
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("strict_required_status_checks_policy")));
});

test("FAILS when live has an EXTRA rule type not in committed (F2, bidirectional)", () => {
  const live = liveMatching();
  live.rules.push({ type: "required_signatures" });
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("required_signatures")));
});

test("FAILS when live has an EXTRA bypass actor not in committed (F1, a protection weakening)", () => {
  const live = liveMatching();
  live.bypass_actors.push({ actor_id: 99, actor_type: "Team", bypass_mode: "always" });
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("bypass actor") && r.includes("99")));
});

test("FAILS when a committed bypass actor is missing on live", () => {
  const live = liveMatching();
  live.bypass_actors = [];
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("bypass actor missing")));
});

test("FAILS when committed requires enforcement active but live is not", () => {
  const live = liveMatching();
  live.enforcement = "disabled";
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("enforcement")));
});

test("FAILS when live is missing a whole rule type committed declares", () => {
  const live = liveMatching();
  live.rules = live.rules.filter((r) => r.type !== "non_fast_forward");
  const { matches, reasons } = diffRuleset(committed(), live);
  assert.equal(matches, false);
  assert.ok(reasons.some((r) => r.includes("non_fast_forward")));
});

test("FAILS CLOSED on a non-object live payload instead of reading as a match", () => {
  for (const bad of [null, undefined, "nope", 42, []]) {
    const { matches } = diffRuleset(committed(), bad);
    assert.equal(matches, false, `non-object live ${JSON.stringify(bad)} must not match`);
  }
  assert.equal(diffRuleset(null, liveMatching()).matches, false);
});

test("string-form check contexts compare equal to object-form (GitHub shape tolerance)", () => {
  const live = liveMatching();
  live.rules.find((r) => r.type === "required_status_checks").parameters.required_status_checks = [
    "lint",
    "typecheck",
  ];
  const { matches } = diffRuleset(committed(), live);
  assert.equal(matches, true);
});

test("the REAL committed main-protection.json is self-consistent (sanity, not a tautology guard)", () => {
  const file = join(repoRoot, ".github", "rulesets", "main-protection.json");
  const real = JSON.parse(readFileSync(file, "utf8"));
  const { matches, reasons } = diffRuleset(real, JSON.parse(JSON.stringify(real)));
  assert.equal(matches, true, reasons.join("; "));
  // And it genuinely carries required status checks (so the postflight has something to verify).
  const checks = real.rules.find((r) => r.type === "required_status_checks");
  assert.ok(checks && checks.parameters.required_status_checks.length > 0);
});
