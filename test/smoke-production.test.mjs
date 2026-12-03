// Detection proof for the post-deploy production smoke test (ADR-0040, verifiable-quality-gates).
//
// Spins a throwaway HTTP server that returns a programmable status + body, points smoke() at it, and asserts
// the verdict. These are the mutation-catching cases: if someone neutralises the status check or the marker
// check in scripts/smoke-production.mjs, the "500", "non-200", or "marker missing" case flips from ok:false
// to ok:true and this suite fails. The retry case proves the loop actually re-requests rather than giving up.

import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { smoke } from "../scripts/smoke-production.mjs";

/** Start a local server with the given handler, run `fn(url)`, then always close the server. */
function withServer(handler, fn) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(handler);
    server.on("error", reject);
    server.listen(0, "127.0.0.1", async () => {
      const { port } = server.address();
      const url = `http://127.0.0.1:${port}/`;
      try {
        resolve(await fn(url));
      } catch (err) {
        reject(err);
      } finally {
        server.close();
      }
    });
  });
}

const FAST = { attempts: 2, delayMs: 1, timeoutMs: 1000, expect: "Sign in" };

test("passes when the page returns 200 with the expected marker", async () => {
  const result = await withServer(
    (_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><title>Sign in · TrackPoli Admin</title>");
    },
    (url) => smoke(url, FAST),
  );
  assert.equal(result.ok, true);
  assert.equal(result.status, 200);
});

test("fails (detects a broken deploy) when the server returns 500", async () => {
  const result = await withServer(
    (_req, res) => {
      res.writeHead(500);
      res.end("boom");
    },
    (url) => smoke(url, FAST),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 500);
  assert.match(result.reason, /500/);
});

test("fails when 200 but the marker is missing (white-screen / wrong content)", async () => {
  const result = await withServer(
    (_req, res) => {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><title>Something Else</title>");
    },
    (url) => smoke(url, FAST),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 200);
  assert.match(result.reason, /marker/);
});

test("treats a redirect from a public route as a failure (redirect:manual)", async () => {
  const result = await withServer(
    (_req, res) => {
      res.writeHead(302, { location: "/elsewhere" });
      res.end();
    },
    (url) => smoke(url, FAST),
  );
  assert.equal(result.ok, false);
  assert.equal(result.status, 302);
});

test("fails after exhausting retries when the host is unreachable", async () => {
  // Nothing is listening on port 1; the connection is refused on every attempt.
  const result = await smoke("http://127.0.0.1:1/", FAST);
  assert.equal(result.ok, false);
  assert.equal(result.attempts, 2);
});

test("returns a clean failure when no URL is given", async () => {
  const result = await smoke(undefined, FAST);
  assert.equal(result.ok, false);
  assert.equal(result.status, null);
  assert.equal(result.attempts, 0);
});

test("recovers on a later attempt (cold start) — proves the retry actually retries", async () => {
  let hits = 0;
  const result = await withServer(
    (_req, res) => {
      hits += 1;
      if (hits === 1) {
        res.writeHead(503);
        res.end("warming up");
      } else {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<!doctype html><title>Sign in · TrackPoli Admin</title>");
      }
    },
    (url) => smoke(url, { attempts: 3, delayMs: 1, timeoutMs: 1000, expect: "Sign in" }),
  );
  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
});

test("sends the Vercel protection-bypass header when one is provided", async () => {
  let received;
  const result = await withServer(
    (req, res) => {
      received = req.headers["x-vercel-protection-bypass"];
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<!doctype html><title>Sign in · TrackPoli Admin</title>");
    },
    (url) => smoke(url, { ...FAST, headers: { "x-vercel-protection-bypass": "bypass-token-123" } }),
  );
  assert.equal(result.ok, true);
  assert.equal(received, "bypass-token-123");
});
