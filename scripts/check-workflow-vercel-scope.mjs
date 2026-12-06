// Vercel rollback scope gate (ADR-0049; structural guard 6 — a scopeless rollback must never block recovery).
//
// WHY: the production deploy's safety net is `vercel rollback`: the auto-rollback step re-promotes the last
// known-good deployment when the smoke test fails, and the manual `rollback` dispatch is the human break-glass
// (ADR-0040). Both ran as `vercel rollback --token=…` with NO team scope. Unlike `vercel pull`/`build`/`deploy`,
// which run against the project link that `vercel pull` writes locally from VERCEL_ORG_ID/VERCEL_PROJECT_ID,
// the rollback steps do NOT `vercel pull` first, so the CLI cannot resolve the team from a token alone and
// exits "User not found (404)" — the rollback itself fails, exactly when the pipeline is already failing. The
// immediate bug was fixed by passing `--scope "$VERCEL_ORG_ID"` (and giving the manual job the org/project
// env) on both invocations. This gate is the STRUCTURAL guard that keeps it fixed: it makes a `vercel rollback`
// with no `--scope` impossible to merge, so no future edit (or a copy-paste into a new workflow) can silently
// reintroduce a recovery path that 404s when it is needed most.
//
// WHAT this script owns: the TESTABLE assertion that EVERY `vercel rollback` invocation in `.github/workflows`
// passes `--scope` (either `--scope <team>` or `--scope=<team>`). It is a scanner over the workflow YAML, not a
// full shell parser: it joins backslash line-continuations, then splits each logical line into COMMAND segments
// on the top-level operators `&&`, `||`, `;`, `|` (outside quotes) and strips a trailing `# …` comment, so a
// `vercel rollback` is judged on ITS OWN command's `--scope`, not a `--scope` that belongs to a neighbouring
// `vercel deploy` or sits in a comment on the same line. It errs toward OVER-flagging (a `--scope` masked by
// exotic quoting fails the rollback rather than passing it), never under-flagging the recovery command, and it
// is PROVEN by test/workflow-vercel-scope.test.mjs (verifiable-quality-gates): neutralise the check and a
// fixture flips, and the same-line/neighbour-command/comment masks are tested as FAILS. It is scoped to
// `vercel rollback` on purpose (arch-encode: a specific, greppable negative rule beats a vague "scope every
// vercel command") — `pull`/`build`/`deploy` resolve their team from the pulled project link and legitimately
// carry no `--scope`, so the exact command this guards is the one whose missing scope broke the recovery path.
// Honest limit: the segmenter is quote-aware but not a shell; a `&&`/`;`/`#` buried inside exotic nested
// quoting could split or truncate a segment and make the gate stricter (a false FAIL), never laxer.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// A `vercel rollback` invocation: the CLI name (optionally `npx … vercel`), then the `rollback` subcommand.
const ROLLBACK = /\bvercel\s+rollback\b/;
// `--scope <team>` or `--scope=<team>`: an explicit team, never resolved from an absent project link.
const HAS_SCOPE = /--scope(?:=|\s)/;

/**
 * Split one logical shell line into command segments on the top-level operators `&&`, `||`, `;`, `|` that sit
 * OUTSIDE single/double quotes, and drop a trailing `# …` comment (a `#` at the start of a token, outside
 * quotes). This isolates each command so a `vercel rollback` is never credited with a `--scope` that belongs to
 * a different command or a comment on the same line. Quote-aware, not a full shell: exotic nested quoting can
 * only over-split (stricter), never merge two commands into one.
 * @param {string} line
 * @returns {string[]}
 */
function commandSegments(line) {
  const segs = [];
  let cur = "";
  let quote = null; // "'" or '"' while inside a quoted run, else null
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      cur += c;
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; cur += c; continue; }
    // A `#` that begins a token (line/segment start or after whitespace) starts a comment to end of line.
    if (c === "#" && (cur === "" || /\s$/.test(cur))) break;
    if ((c === "&" && line[i + 1] === "&") || (c === "|" && line[i + 1] === "|")) { segs.push(cur); cur = ""; i++; continue; }
    if (c === ";" || c === "|") { segs.push(cur); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim() !== "") segs.push(cur);
  return segs;
}

/**
 * Join shell backslash line-continuations so one logical command is one entry, split each logical line into
 * command segments, and report every segment that invokes `vercel rollback` with whether THAT segment passes
 * `--scope`. Two rollbacks on one line are two hits; a `--scope` on a neighbouring command is not credited.
 * @param {string} text
 * @returns {{line: number, hasScope: boolean}[]}
 */
export function findVercelRollbacks(text) {
  const physical = String(text).split(/\r?\n/);
  // Fold a line ending in an unescaped backslash into the next, keeping the FIRST physical line number.
  const logical = [];
  for (let i = 0; i < physical.length; i++) {
    let line = physical[i];
    const startLine = i + 1;
    while (/\\\s*$/.test(line) && i + 1 < physical.length) {
      line = line.replace(/\\\s*$/, " ") + physical[++i];
    }
    logical.push({ line: startLine, text: line });
  }
  const hits = [];
  for (const { line, text: l } of logical) {
    for (const seg of commandSegments(l)) {
      if (ROLLBACK.test(seg)) hits.push({ line, hasScope: HAS_SCOPE.test(seg) });
    }
  }
  return hits;
}

/**
 * Pure verdict over a set of workflow files: does every `vercel rollback` invocation pass `--scope`?
 * @param {{name: string, text: string}[]} files
 * @returns {{ok: boolean, reasons: string[], rollbacksChecked: number}}
 */
export function assertRollbacksScoped(files) {
  const reasons = [];
  let rollbacksChecked = 0;
  for (const { name, text } of files) {
    for (const hit of findVercelRollbacks(text)) {
      rollbacksChecked++;
      if (!hit.hasScope) {
        reasons.push(`${name}:${hit.line} — \`vercel rollback\` passes no \`--scope\`, so the CLI cannot resolve the team and exits "User not found (404)"; pass \`--scope "$VERCEL_ORG_ID"\``);
      }
    }
  }
  return { ok: reasons.length === 0, reasons, rollbacksChecked };
}

/** Read every *.yml / *.yaml workflow file under a directory (non-recursive, as GitHub requires). */
function readWorkflows(dir) {
  return readdirSync(dir)
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => ({ name: `${dir}/${f}`, text: readFileSync(join(dir, f), "utf8") }));
}

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────
//   --dir <workflows-dir>
function parseArgs(argv) {
  const a = { dir: null };
  const rest = argv.slice(2);
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--dir") a.dir = rest[++i];
  }
  return a;
}

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/check-workflow-vercel-scope.mjs")) {
  const args = parseArgs(process.argv);
  const dir = args.dir || ".github/workflows";
  let files;
  try {
    files = readWorkflows(dir);
  } catch (err) {
    console.error(`VERCEL-SCOPE FAIL: cannot read workflows in ${dir} (${err.code || err.message}).`);
    process.exit(1);
  }
  const verdict = assertRollbacksScoped(files);
  if (verdict.ok) {
    console.error(`vercel-scope verified: all ${verdict.rollbacksChecked} \`vercel rollback\` invocation(s) in ${dir} pass --scope.`);
    process.exit(0);
  }
  console.error(`VERCEL-SCOPE FAIL — a scopeless \`vercel rollback\` 404s and leaves a failed deploy unrecovered (ADR-0040/0049):\n - ${verdict.reasons.join("\n - ")}`);
  process.exit(1);
}
