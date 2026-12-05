// Behavioural test for scripts/ci-supabase-start.sh (the resilient CI Supabase launcher).
//
// The flake it heals ("failed to bind host port 54322: address already in use" from `supabase
// start`) cannot be reproduced in a unit test, so we do NOT need a real Supabase. Instead we put a
// STUB `supabase` on PATH whose `start` succeeds or fails on command, and assert the wrapper's
// contract directly:
//   1. clean slate   — `supabase stop` is called BEFORE every `supabase start` (clears a stale
//                      container holding a fixed port),
//   2. self-heals    — a transient start failure is retried and the job still succeeds,
//   3. bounded+loud  — a persistent failure is retried only ATTEMPTS times, then exits non-zero
//                      (never an infinite loop, never a silent pass).
// This is mutation-sensitive by construction: delete the retry loop and case 2 fails; delete the
// attempt bound and case 3 hangs (test timeout = fail); drop the pre-start stop and the ordering
// assertion fails. That is the verifiable-quality-gates property — the test fails when the check is
// neutralised.
//
// LIMIT: the stub stands in for the real CLI, so this proves the wrapper's control flow, not that
// real `supabase start` behaves as assumed. The real behaviour is `observed` in CI, documented in
// the script header. The test runs under bash; where bash is absent (rare local Windows shells) it
// skips with a notice — on the Linux CI `test` job bash is always present, so the gate still blocks.

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, chmodSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const script = join(here, "..", "scripts", "ci-supabase-start.sh");

const bashAvailable = spawnSync("bash", ["-c", "exit 0"]).status === 0;

// A fake `supabase` CLI. It appends every invocation's first arg to $CALL_LOG, and for `start` it
// exits 0 unless the attempt number (counted in $START_COUNT) is <= $FAIL_STARTS, in which case it
// prints the real bind error and exits 1. `stop` always exits 0.
const STUB = `#!/usr/bin/env bash
cmd="$1"
echo "$cmd" >> "$CALL_LOG"
if [ "$cmd" = "start" ]; then
  n=0; [ -f "$START_COUNT" ] && n=$(cat "$START_COUNT")
  n=$((n + 1)); echo "$n" > "$START_COUNT"
  if [ "$n" -le "\${FAIL_STARTS:-0}" ]; then
    echo "failed to bind host port 0.0.0.0:54322/tcp: address already in use" >&2
    exit 1
  fi
fi
exit 0
`;

function runWrapper({ failStarts, attempts }) {
  const dir = mkdtempSync(join(tmpdir(), "ci-sb-start-"));
  const binDir = join(dir, "bin");
  mkdirSync(binDir, { recursive: true });
  const stubPath = join(binDir, "supabase");
  writeFileSync(stubPath, STUB);
  chmodSync(stubPath, 0o755);
  const callLog = join(dir, "calls.log");
  const startCount = join(dir, "start.count");
  writeFileSync(callLog, "");

  const res = spawnSync("bash", [script], {
    env: {
      ...process.env,
      PATH: `${binDir}${process.platform === "win32" ? ";" : ":"}${process.env.PATH}`,
      CALL_LOG: callLog,
      START_COUNT: startCount,
      FAIL_STARTS: String(failStarts),
      SUPABASE_START_ATTEMPTS: String(attempts),
      SUPABASE_START_RETRY_SLEEP: "0", // do not slow the test
    },
    encoding: "utf8",
    timeout: 20000, // a missing attempt-bound would loop forever; the timeout turns that into a failure
  });
  const calls = existsSync(callLog)
    ? readFileSync(callLog, "utf8").split("\n").filter((l) => l.trim().length > 0)
    : [];
  rmSync(dir, { recursive: true, force: true });
  return { res, calls };
}

test("clean start: one stop (clean slate) then a successful start, exit 0", { skip: bashAvailable ? false : "bash not available" }, () => {
  const { res, calls } = runWrapper({ failStarts: 0, attempts: 3 });
  assert.equal(res.status, 0, `expected success, got ${res.status}\n${res.stderr}`);
  assert.deepEqual(calls, ["stop", "start"], "a clean run stops once (clean slate) then starts once");
});

test("self-heals a transient bind flake: start fails once, is retried, job still succeeds", { skip: bashAvailable ? false : "bash not available" }, () => {
  const { res, calls } = runWrapper({ failStarts: 1, attempts: 3 });
  assert.equal(res.status, 0, `expected the retry to succeed, got ${res.status}\n${res.stderr}`);
  const starts = calls.filter((c) => c === "start").length;
  const stops = calls.filter((c) => c === "stop").length;
  assert.equal(starts, 2, "the failed start is retried exactly once more");
  assert.equal(stops, 2, "every start is preceded by a clean-slate stop");
  // Ordering: the sequence is stop,start(fail),stop,start(ok) — a stop precedes each start.
  assert.deepEqual(calls, ["stop", "start", "stop", "start"]);
});

test("bounded and loud: a persistent failure retries only ATTEMPTS times, then exits non-zero", { skip: bashAvailable ? false : "bash not available" }, () => {
  const { res, calls } = runWrapper({ failStarts: 99, attempts: 3 });
  assert.notEqual(res.status, 0, "a persistent start failure must fail the job, not pass");
  const starts = calls.filter((c) => c === "start").length;
  assert.equal(starts, 3, "start is attempted exactly ATTEMPTS (3) times — bounded, no infinite loop");
  assert.match(res.stderr, /not a transient flake/, "it fails loud with a distinct, actionable message");
});

test("the wrapper never hard-codes a single attempt (retry is real, not decorative)", { skip: bashAvailable ? false : "bash not available" }, () => {
  // With attempts=1 a transient failure must NOT be retried (proves ATTEMPTS actually bounds it,
  // not a fixed 3): one start, non-zero exit.
  const { res, calls } = runWrapper({ failStarts: 1, attempts: 1 });
  assert.notEqual(res.status, 0, "with one attempt a failure is terminal");
  assert.equal(calls.filter((c) => c === "start").length, 1, "attempts=1 means exactly one start");
});

test("EVERY workflow routes Supabase through the shared helper — no bare `supabase start` anywhere", { skip: bashAvailable ? false : "bash not available" }, () => {
  // Contract: the heal only works if every workflow that boots Supabase routes through this script.
  // Reviewed hardening (judge-arch MED-1/MED-2): glob ALL workflow files (a new workflow is covered,
  // not just three hardcoded ones); match a bare start WITH ARGS too (`supabase start --debug`
  // bypassed the old exact-line regex); and count only REAL run-body invocations of the helper, not
  // any text mention — so deleting the real call while leaving a comment that names the script can no
  // longer keep the count at 5. Neutralising the contract (reintroduce a bare start, or drop a real
  // call) now fails this test.
  const wfDir = join(here, "..", ".github", "workflows");
  const wfFiles = readdirSync(wfDir).filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"));
  assert.ok(wfFiles.length > 0, "there are workflow files to scan");

  // A bare start = a line that, after indentation, BEGINS with `supabase start` (optionally with
  // args). A comment line begins with `#`, and a prose mention sits mid-line, so neither matches.
  const bareStart = /^\s*supabase\s+start\b/;
  // A real helper call = a run-body line that, after indentation, BEGINS with the bash invocation.
  // The explanatory comment in deploy-production.yml begins with `#`, so it does NOT match.
  const helperCall = /^\s*bash\s+scripts\/ci-supabase-start\.sh\b/;

  let callSites = 0;
  for (const f of wfFiles) {
    const text = readFileSync(join(wfDir, f), "utf8");
    for (const line of text.split("\n")) {
      assert.doesNotMatch(
        line,
        bareStart,
        `bare 'supabase start' in ${f} bypasses the resilient helper: "${line.trim()}"`,
      );
      if (helperCall.test(line)) callSites += 1;
    }
  }
  assert.ok(callSites >= 5, `expected >=5 real helper call sites across workflows, found ${callSites}`);
});
