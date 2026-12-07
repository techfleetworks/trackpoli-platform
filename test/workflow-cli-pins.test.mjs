// Detection proof for the CI tool-pin gate (ADR-0048; verifiable-quality-gates).
//
// The gate asserts every `supabase/setup-cli` step in the workflows pins an EXACT version. These cases prove
// it DETECTS a floating pin (the exact regression that broke every production deploy, ADR-0047) and does not
// pass vacuously: neutralise the check (treat `latest` or a missing `version:` as fine) and one of these
// flips and the suite fails. The fixtures are workflow-YAML snippets, so the parser is proven against the
// real shape without needing a live CI run.

import { test } from "node:test";
import assert from "node:assert/strict";
import { findSetupCliPins, assertCliPinned } from "../scripts/check-workflow-cli-pins.mjs";

const PINNED = `
jobs:
  db:
    steps:
      - uses: actions/checkout@v4
      - uses: supabase/setup-cli@v1
        with:
          # pinned deliberately
          version: 3.2.0
      - name: do things
        run: echo ok
`;

const FLOATING_LATEST = `
jobs:
  deploy:
    steps:
      - uses: supabase/setup-cli@v1
        with:
          version: latest
`;

const NO_VERSION = `
jobs:
  deploy:
    steps:
      - uses: supabase/setup-cli@v1
        with:
          foo: bar
      - name: next step
        run: echo hi
`;

const TWO_STEPS_ONE_FLOATS = `
jobs:
  a:
    steps:
      - uses: supabase/setup-cli@v1
        with:
          version: 3.2.0
  b:
    steps:
      - uses: supabase/setup-cli@v1
        with:
          version: "beta"
`;

test("findSetupCliPins reads the version a setup-cli step pins", () => {
  const steps = findSetupCliPins(PINNED);
  assert.equal(steps.length, 1);
  assert.equal(steps[0].version, "3.2.0");
});

test("findSetupCliPins does NOT miscredit a later step's version to a version-less step", () => {
  const steps = findSetupCliPins(NO_VERSION);
  assert.equal(steps.length, 1);
  assert.equal(steps[0].version, null); // the `run: echo hi` step's lines must not leak a version in
});

test("assertCliPinned passes when every setup-cli pins an exact version", () => {
  const v = assertCliPinned([{ name: "db.yml", text: PINNED }]);
  assert.equal(v.ok, true);
  assert.equal(v.stepsChecked, 1);
});

test("assertCliPinned FAILS on version: latest (the ADR-0047 regression)", () => {
  const v = assertCliPinned([{ name: "deploy.yml", text: FLOATING_LATEST }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons[0], /latest/);
});

test("assertCliPinned FAILS when a setup-cli step sets no version at all", () => {
  const v = assertCliPinned([{ name: "deploy.yml", text: NO_VERSION }]);
  assert.equal(v.ok, false);
  assert.match(v.reasons[0], /no `version:`|floats/);
});

test("assertCliPinned FAILS on a floating tag like beta, and flags the right step of two", () => {
  const v = assertCliPinned([{ name: "multi.yml", text: TWO_STEPS_ONE_FLOATS }]);
  assert.equal(v.ok, false);
  assert.equal(v.reasons.length, 1); // only the floating one
  assert.match(v.reasons[0], /beta/);
  assert.equal(v.stepsChecked, 2);
});

test("assertCliPinned passes an empty set (no setup-cli anywhere) without a vacuous claim", () => {
  const v = assertCliPinned([{ name: "check.yml", text: "jobs:\n  a:\n    steps:\n      - run: echo hi\n" }]);
  assert.equal(v.ok, true);
  assert.equal(v.stepsChecked, 0);
});
