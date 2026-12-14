// Contract test for the --check DRIFT DETECTOR mode of scripts/apply-ruleset.sh (guard 4, ADR-0045).
//
// The DETECTION logic (does live match committed?) is proven by test/ruleset-diff.test.mjs — a 14-case
// mutation suite over diffRuleset. This file does NOT re-test detection; it proves the guard-4 WRAPPER
// contract that the shell adds on top of that shared brain:
//   1. a --check mode exists,
//   2. it is READ-ONLY — the check path exits before the script can reach any ruleset write (PUT/POST),
//   3. both the apply postflight and --check go through ONE comparison path (verify_live_matches),
//      so the detector can never drift from what the apply verifies.
// Neutralising any of these (making --check fall through to a write, forking a second compare path,
// deleting the mode) turns a case here red. It is a source-contract test: a shell drift detector cannot
// be unit-run without a live admin-authenticated gh, so the invariant that matters most — "the detector
// never writes" — is proven structurally instead of by faking the GitHub API.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const script = readFileSync(join(here, "..", "scripts", "apply-ruleset.sh"), "utf8");

test("a --check (drift-detector) mode exists and is parsed", () => {
  assert.match(script, /--check/, "the script documents/accepts --check");
  assert.match(script, /MODE="check"/, "a --check argument sets MODE=check");
  assert.match(script, /if \[ "\$MODE" = "check" \]/, "there is a check-mode branch");
});

test("READ-ONLY: the --check branch exits before the script can reach any ruleset write", () => {
  const checkExit = script.indexOf("NO DRIFT"); // the check-mode success path ends in `exit 0`
  const firstPut = script.indexOf("gh api -X PUT");
  const firstPost = script.indexOf("gh api -X POST");
  assert.ok(checkExit > 0, "check-mode early exit is present");
  assert.ok(firstPut > 0 && firstPost > 0, "the apply path still has its PUT/POST writes");
  assert.ok(
    checkExit < firstPut && checkExit < firstPost,
    "the check-mode branch must exit BEFORE any PUT/POST — a drift check must never write",
  );
});

test("READ-ONLY (stronger): no ruleset write appears INSIDE the --check branch itself (review F2)", () => {
  // Not just "the branch exits before the apply's writes" — also prove no PUT/POST was inserted within
  // the check branch. The branch runs from its `if` to the "Find an existing ruleset" comment that
  // begins the apply path; assert that whole region contains no ruleset-mutating gh call.
  const start = script.indexOf('if [ "$MODE" = "check" ]');
  const end = script.indexOf("# Find an existing ruleset", start);
  assert.ok(start > 0 && end > start, "the check branch is locatable before the apply path");
  const branch = script.slice(start, end);
  assert.doesNotMatch(
    branch,
    /gh api\s+-X\s+(PUT|POST)/,
    "the --check branch must contain no ruleset write (PUT/POST) anywhere inside it",
  );
  // And it must leave via an exit (never fall through into the apply upsert below).
  assert.match(branch, /\bexit\b/, "the check branch terminates with exit, never falls through to a write");
});

test("the drift check distinguishes an infrastructure error from a real drift (review F1)", () => {
  // verify_live_matches returns 2 on a fetch failure; the check branch must treat rc>=2 as a
  // non-drift infrastructure error, so a transient blip in the scheduled job is not reported as drift.
  assert.match(script, /return 2/, "a fetch failure returns an infrastructure code, not a drift code");
  assert.match(
    script,
    /not a drift verdict/,
    "the check branch reports an infrastructure failure distinctly from DRIFT DETECTED",
  );
});

test("a drift makes --check FAIL loud (non-zero), never a silent pass", () => {
  // The check-mode failure path must emit a GitHub-annotated error and exit 1 on drift.
  assert.match(script, /DRIFT DETECTED/, "drift is reported, not swallowed");
  const driftIdx = script.indexOf("DRIFT DETECTED");
  const exit1After = script.indexOf("exit 1", driftIdx);
  assert.ok(exit1After > driftIdx, "the drift path exits non-zero");
});

test("ONE comparison path: apply postflight and --check share verify_live_matches", () => {
  const defs = (script.match(/verify_live_matches\(\)\s*\{/g) || []).length;
  assert.equal(defs, 1, "verify_live_matches is defined exactly once (no forked compare logic)");
  // It is referenced by the check branch AND the postflight (3 total: 1 def + >=2 calls).
  const refs = (script.match(/verify_live_matches/g) || []).length;
  assert.ok(refs >= 3, "both the drift check and the apply postflight call the shared verifier");
});

test("the detector reuses the proven diff module, not a hand-rolled comparison", () => {
  assert.match(
    script,
    /ruleset-diff\.mjs/,
    "comparison goes through scripts/ruleset-diff.mjs (the mutation-tested brain), not inline shell",
  );
});
