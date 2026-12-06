// Detection proof for the Vercel rollback recovery gate (ADR-0050; verifiable-quality-gates).
//
// The gate asserts every `vercel rollback` in the workflows resolves its team from a pulled project link: it
// passes NO `--scope` (a team-id scope 404s "User not found", proven live) AND a `vercel pull` precedes it in
// the SAME job (so a `.vercel` link exists). These cases prove the check DETECTS both failure shapes — the
// team-id `--scope` that the ADR-0049 live run exposed, and a rollback with no preceding pull — and does not
// pass vacuously: neutralise the check (treat every rollback as clean) and the FAIL cases flip and the suite
// fails. The fixtures are workflow-YAML snippets, so the scanner is proven against the real job/step shape —
// backslash continuation and multi-job files included — without needing a live CI run.

import { test } from "node:test";
import assert from "node:assert/strict";
import { findVercelRollbacks, assertRollbacksResolveViaLink } from "../scripts/check-workflow-vercel-rollback.mjs";

// The fixed auto-rollback: `vercel pull` runs in an EARLIER step of the same job (as the deploy step does),
// then a scopeless rollback resolves the team from that link.
const FIXED_AUTO = `
jobs:
  deploy:
    steps:
      - name: Deploy
        run: |
          npx --yes vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
          npx --yes vercel deploy --prebuilt --prod --token="$VERCEL_TOKEN"
      - name: Roll back on smoke failure
        run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

// The fixed manual job: pull then rollback in the same run block, scopeless.
const FIXED_MANUAL = `
jobs:
  rollback:
    steps:
      - name: Roll back
        run: |
          npx --yes vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
          npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

// THE LIVE BUG (ADR-0049 regression): a pull precedes the rollback, but the rollback carries a team-id
// `--scope` — the exact shape that 404'd in production even with the link present.
const SCOPED_WITH_PULL = `
jobs:
  deploy:
    steps:
      - run: npx --yes vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
      - run: npx --yes vercel rollback --yes --scope "$VERCEL_ORG_ID" --token="$VERCEL_TOKEN"
`;

const SCOPE_EQUALS_WITH_PULL = `
jobs:
  deploy:
    steps:
      - run: npx --yes vercel pull --yes --token="$VERCEL_TOKEN"
      - run: npx --yes vercel rollback --yes --scope=team_abc --token="$VERCEL_TOKEN"
`;

// A scopeless rollback with NO pull anywhere in its job: no link to resolve the team from.
const SCOPELESS_NO_PULL = `
jobs:
  rollback:
    steps:
      - name: Roll back
        run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

// A pull in a DIFFERENT job must not satisfy a rollback.
const PULL_DIFFERENT_JOB = `
jobs:
  prep:
    steps:
      - run: npx --yes vercel pull --yes --token="$VERCEL_TOKEN"
  rollback:
    steps:
      - run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

// A pull that appears AFTER the rollback in the same job does not count (order matters).
const PULL_AFTER_ROLLBACK = `
jobs:
  x:
    steps:
      - run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
      - run: npx --yes vercel pull --yes --token="$VERCEL_TOKEN"
`;

// `vercel pull && vercel rollback` on one logical line: the pull segment precedes the rollback segment.
const PULL_AND_ROLLBACK_ONE_LINE = `
jobs:
  x:
    steps:
      - run: npx vercel pull --yes --token="$T" && npx vercel rollback --yes --token="$T"
`;

const NO_ROLLBACK = `
jobs:
  deploy:
    steps:
      - run: npx --yes vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
      - run: npx --yes vercel deploy --prebuilt --prod --token="$VERCEL_TOKEN"
`;

// Two rollbacks, both with a preceding pull; one carries --scope. Only the scoped one is flagged.
const TWO_ONE_SCOPED = `
jobs:
  a:
    steps:
      - run: npx --yes vercel pull --yes --token="$T"
      - run: npx --yes vercel rollback --yes --scope "$VERCEL_ORG_ID" --token="$T"
  b:
    steps:
      - run: npx --yes vercel pull --yes --token="$T"
      - run: npx --yes vercel rollback --yes --token="$T"
`;

// Adversarial isolation (judge-arch Finding 1, carried forward): a scopeless rollback with a preceding pull
// must PASS even when a NEIGHBOURING command or a trailing comment mentions --scope — the segmenter must not
// credit that --scope to the rollback (which would be a false FAIL).
const NEIGHBOUR_SCOPE_CLEAN = `
jobs:
  x:
    steps:
      - run: npx vercel pull --token="$T"
      - run: npx vercel rollback --yes --token="$T" && npx vercel deploy --scope team_x --token="$T"
`;

const COMMENT_SCOPE_CLEAN = `
jobs:
  x:
    steps:
      - run: npx vercel pull --token="$T"
      - run: npx vercel rollback --yes --token="$T"   # a --scope here would 404
`;

// Under-flag vector from the fresh-context review: a job key with a trailing inline comment must still reset
// the per-job "a pull was seen", or a pull from the PREVIOUS job leaks in and a pull-less rollback passes.
const JOBKEY_INLINE_COMMENT = `
jobs:
  prep:
    steps:
      - run: npx vercel pull --yes --token="$T"
  rollback:  # manual break-glass
    steps:
      - run: npx vercel rollback --yes --token="$T"
`;

// Under-flag vector from the review: a literal "vercel pull" outside a run: command (here in a step name) must
// NOT count as a pull, or it masks a genuinely pull-less rollback.
const PULL_IN_NAME = `
jobs:
  x:
    steps:
      - name: run vercel pull first, then roll back
        run: npx vercel rollback --yes --token="$T"
`;

test("findVercelRollbacks reports hasScope and pullBefore per invocation", () => {
  const auto = findVercelRollbacks(FIXED_AUTO);
  assert.equal(auto.length, 1);
  assert.equal(auto[0].hasScope, false);
  assert.equal(auto[0].pullBefore, true);

  const bug = findVercelRollbacks(SCOPED_WITH_PULL);
  assert.equal(bug.length, 1);
  assert.equal(bug[0].hasScope, true);  // the live regression
  assert.equal(bug[0].pullBefore, true);
});

test("the fixed auto-rollback passes: scopeless, pull in an earlier step of the same job", () => {
  assert.equal(assertRollbacksResolveViaLink([{ name: "deploy.yml", text: FIXED_AUTO }]).ok, true);
});

test("the fixed manual job passes: pull then scopeless rollback in one run block", () => {
  assert.equal(assertRollbacksResolveViaLink([{ name: "deploy.yml", text: FIXED_MANUAL }]).ok, true);
});

test("FAILS the live bug: a team-id --scope even with a preceding pull (ADR-0049 regression)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: SCOPED_WITH_PULL }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /--scope|User not found/);
  const eq = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: SCOPE_EQUALS_WITH_PULL }]);
  assert.equal(eq.ok, false);
});

test("FAILS a scopeless rollback with no pull in its job (no project link)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: SCOPELESS_NO_PULL }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /no .*vercel pull|project link/);
});

test("FAILS when the pull is in a different job than the rollback", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: PULL_DIFFERENT_JOB }]);
  assert.equal(v.ok, false);
});

test("FAILS when the pull appears after the rollback in the same job (order matters)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: PULL_AFTER_ROLLBACK }]);
  assert.equal(v.ok, false);
});

test("passes `vercel pull && vercel rollback` on one line (ordered segments)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "x.yml", text: PULL_AND_ROLLBACK_ONE_LINE }]);
  assert.equal(v.ok, true);
});

test("does not flag non-rollback vercel commands (pull/deploy); rollbacksChecked is 0", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: NO_ROLLBACK }]);
  assert.equal(v.ok, true);
  assert.equal(v.rollbacksChecked, 0);
});

test("flags only the scoped one of two pulled rollbacks; counts both", () => {
  const v = assertRollbacksResolveViaLink([{ name: "multi.yml", text: TWO_ONE_SCOPED }]);
  assert.equal(v.ok, false);
  assert.equal(v.rollbacksChecked, 2);
  assert.equal(v.reasons.length, 1); // only the --scope one; both have a preceding pull
});

test("a --scope on a NEIGHBOURING command does not falsely fail a clean rollback (Finding 1)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "x.yml", text: NEIGHBOUR_SCOPE_CLEAN }]);
  assert.equal(v.ok, true); // the deploy's --scope must not be credited to the rollback
});

test("a --scope only in a trailing comment does not falsely fail a clean rollback (Finding 1)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "x.yml", text: COMMENT_SCOPE_CLEAN }]);
  assert.equal(v.ok, true);
});

test("FAILS a pull-less rollback even when the job key carries an inline comment (review Finding 1)", () => {
  // The pull is in the PREVIOUS job; the `rollback:  # manual` key must still reset per-job pull state.
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: JOBKEY_INLINE_COMMENT }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /no .*vercel pull|project link/);
});

test("FAILS a rollback whose only 'vercel pull' is in a step name, not a run command (review Finding 1)", () => {
  const v = assertRollbacksResolveViaLink([{ name: "deploy.yml", text: PULL_IN_NAME }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join("\n"), /no .*vercel pull|project link/);
});
