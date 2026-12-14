// Vercel rollback recovery gate (ADR-0050; structural guard 6 — a `vercel rollback` must resolve its team the
// proven way, or it 404s and leaves a failed deploy unrecovered). Supersedes the ADR-0049 guard.
//
// WHY: the production deploy's safety net is `vercel rollback`: the auto-rollback step re-promotes the last
// known-good deployment when the smoke test fails, and the manual `rollback` dispatch is the human break-glass
// (ADR-0040). ADR-0049 assumed the rollback 404'd because it lacked `--scope`, and made the gate REQUIRE
// `--scope "$VERCEL_ORG_ID"`. The live production run disproved that: with `--scope "$VERCEL_ORG_ID"` present
// AND a `.vercel/project.json` link already written by the deploy step in the same job, the rollback STILL
// exited `Error: Not able to load user because of unexpected error: User not found. (404)` — while the very
// same token had run `vercel deploy` (no `--scope`, resolving the team from the pulled link) seconds earlier
// with no error. The team-id `--scope` is what triggers the failing user/team lookup. The real, proven fix is
// to resolve the team the way `vercel deploy`/`build`/`pull` already do: from the pulled project link, with NO
// `--scope`. So the invariant is INVERTED here from ADR-0049.
//
// WHAT this script owns: the TESTABLE assertion that EVERY `vercel rollback` invocation in `.github/workflows`
//   (1) passes NO `--scope` (any `--scope <team>` / `--scope=<team>`), and
//   (2) is preceded, in an EARLIER line of the SAME job, by a `vercel pull` that writes the project link.
// Together these guarantee the rollback resolves its team from the project link (the mechanism proven to work
// with this token), never from a `--scope` team id (the mechanism proven to 404). Condition (2) is job-scoped:
// the auto-rollback step legitimately relies on the `vercel pull` run by the deploy step earlier in the SAME
// `deploy` job, so a pull in a DIFFERENT job does not satisfy a rollback, and a pull that appears AFTER the
// rollback does not either.
//
// It is a scanner over the workflow YAML, not a full YAML parser. It folds shell backslash line-continuations,
// splits each logical line into COMMAND segments on the top-level operators `&&`, `||`, `;`, `|` (outside
// quotes) and strips a trailing `# …` comment, so a `vercel rollback` is judged on ITS OWN command's `--scope`,
// not a `--scope` on a neighbouring `vercel deploy` or in a comment. Job boundaries are read from indentation
// under the `jobs:` key, with a trailing inline `# …` comment stripped before the job-key test (so a key like
// `rollback:  # manual` still resets the per-job "a pull was seen"); and a `vercel pull` is credited ONLY when
// it appears in `run:` command context (an inline `run:` value or a `run:` block body), never in a step `name:`
// or a comment — both of these are under-flag holes a fresh-context review surfaced and this scanner closes. It
// errs toward OVER-flagging (a `#`/separator buried in exotic nested quoting, or an unusual indentation, can
// only over-split or force a false FAIL, never let a `--scope` or a pull-less rollback through) and is PROVEN by
// test/workflow-vercel-rollback.test.mjs (verifiable-quality-gates): neutralise the check and the fixtures flip.
// It is scoped to `vercel rollback` on purpose (arch-encode: a specific, greppable negative rule beats a vague
// "scope every vercel command").

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// A `vercel rollback` invocation: the CLI name (optionally `npx … vercel`), then the `rollback` subcommand.
const ROLLBACK = /\bvercel\s+rollback\b/;
// A `vercel pull` invocation: the command that writes `.vercel/project.json` so the team resolves from the link.
const PULL = /\bvercel\s+pull\b/;
// `--scope <team>` or `--scope=<team>`: the team-id lookup that 404s on rollback; must be absent.
const HAS_SCOPE = /--scope(?:=|\s)/;

/**
 * Split one logical shell line into command segments on the top-level operators `&&`, `||`, `;`, `|` that sit
 * OUTSIDE single/double quotes, and drop a trailing `# …` comment (a `#` at the start of a token, outside
 * quotes). This isolates each command so a `vercel rollback` is never credited with a `--scope` that belongs to
 * a different command or a comment on the same line, and so a `vercel pull && vercel rollback` is seen as two
 * ordered commands. Quote-aware, not a full shell: exotic nested quoting can only over-split (stricter), never
 * merge two commands into one.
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
 * Return the code part of a line with a trailing `# …` comment removed (a `#` that begins a token, outside
 * quotes). Used so a YAML job key carrying an inline comment (`rollback:  # manual`) is still recognised as a
 * job key — without this, the job-boundary reset is skipped and a `vercel pull` from the previous job leaks in.
 * @param {string} line
 * @returns {string}
 */
function stripTrailingComment(line) {
  let out = "";
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { out += c; if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; out += c; continue; }
    if (c === "#" && (out === "" || /\s$/.test(out))) break;
    out += c;
  }
  return out;
}

/** Leading-space count of a physical line (tabs are not valid YAML indentation, so spaces only). */
function indentOf(line) {
  const m = line.match(/^( *)/);
  return m ? m[1].length : 0;
}

/**
 * Fold shell backslash line-continuations so one logical command is one entry, keeping the FIRST physical line
 * number and that first line's indentation (used for job-boundary detection).
 * @param {string} text
 * @returns {{line: number, indent: number, text: string}[]}
 */
function logicalLines(text) {
  const physical = String(text).split(/\r?\n/);
  const out = [];
  for (let i = 0; i < physical.length; i++) {
    let line = physical[i];
    const startLine = i + 1;
    const indent = indentOf(line);
    while (/\\\s*$/.test(line) && i + 1 < physical.length) {
      line = line.replace(/\\\s*$/, " ") + physical[++i];
    }
    out.push({ line: startLine, indent, text: line });
  }
  return out;
}

/**
 * Walk one workflow file in order and report every `vercel rollback` invocation with, for THAT invocation,
 * whether its own command passes `--scope` and whether a `vercel pull` preceded it in the same job.
 *
 * Job boundaries: the first key indented under `jobs:` sets the job-key indent; each later line at exactly that
 * indent of the form `<key>:` starts a new job (and resets "a pull has been seen"). A line dedented to `jobs:`'
 * own indent or shallower ends the jobs block.
 * @param {string} text
 * @returns {{line: number, hasScope: boolean, pullBefore: boolean}[]}
 */
export function findVercelRollbacks(text) {
  const lines = logicalLines(text);
  let jobsIndent = null;      // indent of the `jobs:` key
  let jobKeyIndent = null;    // indent of a job key (first child of `jobs:`)
  let inJobs = false;
  let pullSeen = false;       // a `vercel pull` has appeared in the current job, before the current line
  let runIndent = null;       // indent of a `run:` key whose block-scalar body (deeper lines) is shell to scan
  const hits = [];

  // Scan one shell command string (an inline `run:` value, or a line of a `run:` block body) for pull/rollback.
  // Restricting the scan to `run:` context is deliberate: a literal "vercel pull" in a step `name:` or a comment
  // must NOT set pullSeen, or it would mask a genuinely pull-less rollback (an under-flag).
  const scan = (cmd, lineNo) => {
    for (const seg of commandSegments(cmd)) {
      if (PULL.test(seg)) pullSeen = true;
      if (ROLLBACK.test(seg)) hits.push({ line: lineNo, hasScope: HAS_SCOPE.test(seg), pullBefore: pullSeen });
    }
  };

  for (const { line, indent, text: l } of lines) {
    const trimmed = l.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;

    // An open `run:` block scalar ends when a line dedents to the `run:` key or shallower.
    if (runIndent !== null && indent <= runIndent) runIndent = null;

    // A line inside an open `run:` block body is shell: scan it (and only it, plus inline run values below).
    if (runIndent !== null && indent > runIndent) {
      scan(l, line);
      continue;
    }

    if (!inJobs) {
      if (/^jobs:$/.test(stripTrailingComment(l).trim())) {
        jobsIndent = indent;
        inJobs = true;
      }
      continue;
    }

    // Inside the jobs block. A dedent to the `jobs:` key or shallower ends it.
    if (indent <= jobsIndent) {
      inJobs = false;
      jobKeyIndent = null;
      pullSeen = false;
      continue;
    }

    // The first line deeper than `jobs:` sets the job-key indent.
    if (jobKeyIndent === null) jobKeyIndent = indent;

    const code = stripTrailingComment(l).trim();

    // A line at the job-key indent that is a bare `<key>:` (inline comment tolerated) starts a new job.
    if (indent === jobKeyIndent && /^[A-Za-z0-9_-]+:$/.test(code)) {
      pullSeen = false;
      continue;
    }

    // A `run:` step: an inline command, or a block scalar (`|`/`>`) whose deeper lines are the command body.
    const runMatch = l.match(/^\s*-?\s*run:\s?(.*)$/);
    if (runMatch) {
      const inline = runMatch[1].trim();
      if (inline === "" || /^[|>][+-]?\d*$/.test(inline)) {
        runIndent = indent; // block scalar; the command body follows at a deeper indent
      } else {
        scan(inline, line); // inline command
      }
    }
  }
  return hits;
}

/**
 * Pure verdict over a set of workflow files: does every `vercel rollback` resolve its team from a pulled
 * project link (no `--scope`, and a `vercel pull` earlier in the same job)?
 * @param {{name: string, text: string}[]} files
 * @returns {{ok: boolean, reasons: string[], rollbacksChecked: number}}
 */
export function assertRollbacksResolveViaLink(files) {
  const reasons = [];
  let rollbacksChecked = 0;
  for (const { name, text } of files) {
    for (const hit of findVercelRollbacks(text)) {
      rollbacksChecked++;
      if (hit.hasScope) {
        reasons.push(`${name}:${hit.line} — \`vercel rollback\` passes \`--scope\`; a team-id scope makes the CLI 404 "User not found" (ADR-0050). Drop \`--scope\` and resolve the team from the pulled project link.`);
      }
      if (!hit.pullBefore) {
        reasons.push(`${name}:${hit.line} — \`vercel rollback\` has no \`vercel pull\` before it in the same job, so no \`.vercel\` project link exists to resolve the team; add a \`vercel pull\` earlier in this job.`);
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

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/check-workflow-vercel-rollback.mjs")) {
  const args = parseArgs(process.argv);
  const dir = args.dir || ".github/workflows";
  let files;
  try {
    files = readWorkflows(dir);
  } catch (err) {
    console.error(`VERCEL-ROLLBACK FAIL: cannot read workflows in ${dir} (${err.code || err.message}).`);
    process.exit(1);
  }
  const verdict = assertRollbacksResolveViaLink(files);
  if (verdict.ok) {
    console.error(`vercel-rollback verified: all ${verdict.rollbacksChecked} \`vercel rollback\` invocation(s) in ${dir} resolve the team from a pulled project link (no --scope, pull precedes).`);
    process.exit(0);
  }
  console.error(`VERCEL-ROLLBACK FAIL — a rollback that uses a team-id --scope or has no preceding \`vercel pull\` 404s and leaves a failed deploy unrecovered (ADR-0040/0050):\n - ${verdict.reasons.join("\n - ")}`);
  process.exit(1);
}
