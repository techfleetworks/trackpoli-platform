// Post-deploy production smoke test (ADR-0040; closes ADR-0039 KNOWN GAP 1).
//
// WHY: a merge to main auto-deploys to production with no human approval (ADR-0039). A build that compiles
// green but is broken at runtime (a bad env var, an SSR crash, a white screen) would otherwise reach users
// with only a manual rollback to recover. This script is the fail-LOUD gate: the production workflow runs it
// against the EXACT deployment it just shipped (the immutable *.vercel.app URL captured from `vercel deploy`
// stdout) and, on failure, auto-rolls back to the last known-good deployment.
//
// WHAT it checks: the public /admin/sign-in route returns HTTP 200 and the SSR HTML carries a SIGN-IN-
// SPECIFIC marker ("Sign in", which is in the sign-in page <title> "Sign in · TrackPoli Admin" but NOT in
// the root-layout default title "TrackPoli Admin"). That proves the sign-in route actually rendered — not
// merely that the layout booted — the liveness signal a green build does not give. It deliberately does NOT
// sign in or touch the database: a public, side-effect-free request is enough to catch a broken boot, and
// hitting an authenticated/DB path from CI would add surface and flake without catching more of this failure
// class (a DB-reachability readiness probe is a separate, later decision — see ADR-0040 "Options considered").
//
// DEPLOYMENT PROTECTION: the immutable *.vercel.app URL is reachable only if Vercel Deployment Protection is
// off for the project. If it is on, set the repo secret VERCEL_AUTOMATION_BYPASS_SECRET (Vercel's "Protection
// Bypass for Automation" value); the CLI then sends it as the x-vercel-protection-bypass header so the smoke
// request is let through. Without it, a protected deployment returns 401 and the smoke fails LOUD (never a
// silent pass), which the auto-rollback would then treat as a bad deploy — see ADR-0040 Finding/precondition.
//
// It retries with backoff for cold start, then reports a typed result. The CLI exits non-zero on failure so
// the workflow step reds the run. The detection is PROVEN by test/smoke-production.test.mjs
// (verifiable-quality-gates): a 500, a non-200, or a 200 with the marker missing all yield ok:false.

const DEFAULT_MARKER = "Sign in";
const DEFAULT_ATTEMPTS = 5;
const DEFAULT_DELAY_MS = 3000;
const DEFAULT_TIMEOUT_MS = 10000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Smoke-test a single URL. Pure except for the injected fetch + timer, so the test can drive it against a
 * local server with no real network. Returns a typed result and never throws for an expected HTTP/network
 * failure — those become `ok: false` with a human-readable reason, which is what the caller rolls back on.
 *
 * @param {string} url
 * @param {{expect?:string, attempts?:number, delayMs?:number, timeoutMs?:number, headers?:Record<string,string>,
 *          fetchImpl?:typeof fetch, sleepImpl?:(ms:number)=>Promise<void>, log?:(m:string)=>void}} [opts]
 * @returns {Promise<{ok:boolean, status:number|null, reason:string, attempts:number}>}
 */
export async function smoke(url, opts = {}) {
  const {
    expect = DEFAULT_MARKER,
    attempts = DEFAULT_ATTEMPTS,
    delayMs = DEFAULT_DELAY_MS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers = {},
    fetchImpl = fetch,
    sleepImpl = sleep,
    log = () => {},
  } = opts;

  if (!url || typeof url !== "string") {
    return { ok: false, status: null, reason: "no URL provided", attempts: 0 };
  }

  let lastReason = "not attempted";
  let lastStatus = null;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      // redirect:"manual" — a 200 is the pass; a public route that 3xx-redirects is itself an anomaly we
      // want to see as a failure, not quietly follow.
      const res = await fetchImpl(url, { signal: controller.signal, redirect: "manual", headers });
      lastStatus = res.status;
      if (res.status !== 200) {
        lastReason = `HTTP ${res.status} (expected 200)`;
      } else {
        const body = await res.text();
        if (body.includes(expect)) {
          log(`smoke ok on attempt ${attempt}: HTTP 200, marker present`);
          return { ok: true, status: 200, reason: "ok", attempts: attempt };
        }
        lastReason = `HTTP 200 but marker ${JSON.stringify(expect)} not in body (${body.length} bytes)`;
      }
    } catch (err) {
      lastStatus = null;
      lastReason = `request failed: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      clearTimeout(timer);
    }
    log(`smoke attempt ${attempt}/${attempts} failed: ${lastReason}`);
    if (attempt < attempts) await sleepImpl(delayMs);
  }
  return { ok: false, status: lastStatus, reason: lastReason, attempts };
}

function parseArgs(argv) {
  const args = {
    url: null,
    expect: DEFAULT_MARKER,
    attempts: DEFAULT_ATTEMPTS,
    delayMs: DEFAULT_DELAY_MS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
  };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--expect") args.expect = rest[++i];
    else if (a === "--attempts") args.attempts = Number(rest[++i]);
    else if (a === "--delay-ms") args.delayMs = Number(rest[++i]);
    else if (a === "--timeout-ms") args.timeoutMs = Number(rest[++i]);
    else if (!a.startsWith("--") && args.url === null) args.url = a;
  }
  return args;
}

// CLI entry — runs only when this file is executed directly (not when the test imports `smoke`). The
// basename check is cross-platform (no file:// URL comparison, which is brittle on Windows paths), and the
// test file's own basename ("smoke-production.test.mjs") is NOT a suffix of "smoke-production.mjs", so
// importing it never triggers the CLI.
if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/smoke-production.mjs")) {
  const args = parseArgs(process.argv);
  // Optional Vercel "Protection Bypass for Automation": when the secret is present, send it as the
  // documented bypass header so a protected deployment lets the smoke request through. The value is a
  // secret — it is put in the header only, never logged (we log presence, not the value).
  const headers = {};
  const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (bypass) {
    headers["x-vercel-protection-bypass"] = bypass;
    console.log("smoke: sending Vercel protection-bypass header");
  }
  const result = await smoke(args.url, {
    expect: args.expect,
    attempts: args.attempts,
    delayMs: args.delayMs,
    timeoutMs: args.timeoutMs,
    headers,
    log: (m) => console.log(m),
  });
  if (result.ok) {
    console.log(
      `SMOKE PASS: ${args.url} -> HTTP ${result.status} (marker ${JSON.stringify(args.expect)} present) on attempt ${result.attempts}`,
    );
    process.exit(0);
  }
  console.error(
    `SMOKE FAIL: ${args.url} -> ${result.reason} (after ${result.attempts} attempt(s), last status ${result.status})`,
  );
  process.exit(1);
}
