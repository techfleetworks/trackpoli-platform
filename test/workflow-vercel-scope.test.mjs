// Detection proof for the Vercel rollback scope gate (ADR-0049; verifiable-quality-gates).
//
// The gate asserts every `vercel rollback` invocation in the workflows passes `--scope`. These cases prove it
// DETECTS a scopeless rollback (the exact shape that 404s "User not found" and leaves a failed deploy
// unrecovered, ADR-0040/0049) and does not pass vacuously: neutralise the check (treat a missing `--scope` as
// fine) and one of these flips and the suite fails. The fixtures are workflow-YAML `run:` snippets, so the
// scanner is proven against the real shape — backslash continuation included — without needing a live CI run.

import { test } from "node:test";
import assert from "node:assert/strict";
import { findVercelRollbacks, assertRollbacksScoped } from "../scripts/check-workflow-vercel-scope.mjs";

const SCOPED = `
jobs:
  rollback:
    steps:
      - name: Roll back
        run: npx --yes vercel rollback --yes --scope "$VERCEL_ORG_ID" --token="$VERCEL_TOKEN"
`;

const SCOPED_EQUALS = `
jobs:
  rollback:
    steps:
      - run: npx --yes vercel rollback --yes --scope=team_abc --token="$VERCEL_TOKEN"
`;

const SCOPELESS = `
jobs:
  rollback:
    steps:
      - name: Roll back
        run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

const SCOPELESS_CONTINUATION = `
jobs:
  rollback:
    steps:
      - run: |
          npx --yes vercel rollback --yes \\
            --token="$VERCEL_TOKEN"
`;

const SCOPED_CONTINUATION = `
jobs:
  rollback:
    steps:
      - run: |
          npx --yes vercel rollback --yes \\
            --scope "$VERCEL_ORG_ID" --token="$VERCEL_TOKEN"
`;

const TWO_ONE_SCOPELESS = `
jobs:
  auto:
    steps:
      - run: npx --yes vercel rollback --yes --scope "$VERCEL_ORG_ID" --token="$VERCEL_TOKEN"
  manual:
    steps:
      - run: npx --yes vercel rollback --yes --token="$VERCEL_TOKEN"
`;

const NO_ROLLBACK = `
jobs:
  deploy:
    steps:
      - run: npx --yes vercel deploy --prebuilt --prod --token="$VERCEL_TOKEN"
      - run: npx --yes vercel pull --yes --environment=production --token="$VERCEL_TOKEN"
`;

// Adversarial masks (judge-arch Finding 1): a scopeless rollback must NOT be excused by a --scope that belongs
// to a neighbouring command or sits in a comment on the same logical line.
const NEIGHBOUR_SCOPE = `
jobs:
  x:
    steps:
      - run: npx vercel rollback --yes --token="$T" && npx vercel deploy --scope team_x --token="$T"
`;

const COMMENT_SCOPE = `
jobs:
  x:
    steps:
      - run: npx vercel rollback --yes --token="$T"   # remember to add --scope later
`;

const TWO_ROLLBACKS_ONE_LINE = `
jobs:
  x:
    steps:
      - run: npx vercel rollback --scope team_x --token="$T" && npx vercel rollback --token="$T"
`;

test("findVercelRollbacks finds a scoped rollback and sees its --scope", () => {
  const hits = findVercelRollbacks(SCOPED);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].hasScope, true);
});

test("findVercelRollbacks joins a backslash continuation so --scope on the next line counts", () => {
  const hits = findVercelRollbacks(SCOPED_CONTINUATION);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].hasScope, true); // the folded logical line carries --scope
});

test("assertRollbacksScoped passes --scope <team> and --scope=<team>", () => {
  assert.equal(assertRollbacksScoped([{ name: "a.yml", text: SCOPED }]).ok, true);
  assert.equal(assertRollbacksScoped([{ name: "b.yml", text: SCOPED_EQUALS }]).ok, true);
});

test("assertRollbacksScoped FAILS on a scopeless rollback (the ADR-0049 regression)", () => {
  const v = assertRollbacksScoped([{ name: "deploy.yml", text: SCOPELESS }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons[0], /--scope|User not found/);
});

test("assertRollbacksScoped FAILS on a scopeless rollback split across lines (not a false pass)", () => {
  const v = assertRollbacksScoped([{ name: "deploy.yml", text: SCOPELESS_CONTINUATION }]);
  assert.equal(v.ok, false);
  assert.equal(v.rollbacksChecked, 1);
});

test("assertRollbacksScoped flags the right one of two rollbacks", () => {
  const v = assertRollbacksScoped([{ name: "multi.yml", text: TWO_ONE_SCOPELESS }]);
  assert.equal(v.ok, false);
  assert.equal(v.reasons.length, 1); // only the scopeless one
  assert.equal(v.rollbacksChecked, 2);
});

test("assertRollbacksScoped does not flag non-rollback vercel commands (pull/build/deploy)", () => {
  const v = assertRollbacksScoped([{ name: "deploy.yml", text: NO_ROLLBACK }]);
  assert.equal(v.ok, true);
  assert.equal(v.rollbacksChecked, 0); // pull/deploy carry no --scope and must not be flagged
});

test("a --scope on a NEIGHBOURING command does not excuse a scopeless rollback (Finding 1)", () => {
  const v = assertRollbacksScoped([{ name: "x.yml", text: NEIGHBOUR_SCOPE }]);
  assert.equal(v.ok, false); // the deploy's --scope must not credit the rollback
});

test("a --scope mentioned only in a trailing comment does not excuse a scopeless rollback (Finding 1)", () => {
  const v = assertRollbacksScoped([{ name: "x.yml", text: COMMENT_SCOPE }]);
  assert.equal(v.ok, false);
});

test("two rollbacks on one line are both counted; the scopeless one is flagged (Finding 1)", () => {
  const v = assertRollbacksScoped([{ name: "x.yml", text: TWO_ROLLBACKS_ONE_LINE }]);
  assert.equal(v.ok, false);
  assert.equal(v.rollbacksChecked, 2); // not under-counted to 1
  assert.equal(v.reasons.length, 1); // only the second, scopeless one
});
