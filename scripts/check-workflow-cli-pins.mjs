// CI tool-pin safety gate (ADR-0048; structural guard 5 — a floating CI tool must never block a deploy).
//
// WHY: the production deploy boots the Supabase CLI with `supabase/setup-cli@v1`. When that step used
// `version: latest`, the CLI floated — and a release reshaped `supabase migration list`'s output, which broke
// the shadow-apply verification parse and FAILED EVERY production deploy (ADR-0047). The immediate bug was
// fixed by parsing the CLI's JSON contract and pinning the CLI to an exact version everywhere. This gate is
// the STRUCTURAL guard that keeps it fixed: it makes a floating `supabase/setup-cli` version impossible to
// merge, so no future edit (or copy-paste into a new workflow) can silently reintroduce the drift that a
// no-human auto-deploy pipeline (ADR-0039) would carry straight to production.
//
// WHAT this script owns: the TESTABLE assertion that EVERY `supabase/setup-cli` step in `.github/workflows`
// pins an EXACT version (`version: X.Y.Z`), never `latest`, a floating tag, or an absent `version:`. It is a
// line-scanner over the workflow YAML, not a full YAML parser — it over-flags rather than letting a floating
// pin through, and it is PROVEN by test/workflow-cli-pins.test.mjs (verifiable-quality-gates): neutralise the
// check and a fixture flips. It is scoped to `supabase/setup-cli` on purpose (arch-encode: a specific,
// greppable negative rule beats a vague "pin everything"); the exact action it guards is the one whose drift
// actually broke a deploy.

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SETUP_CLI = "supabase/setup-cli";
// An exact, bumpable pin: a three-part semver, optionally quoted. `latest`, `beta`, a bare major, a range, or
// an absent `version:` are all floating and therefore rejected.
const EXACT_VERSION = /^\d+\.\d+\.\d+$/;

/**
 * Find every `supabase/setup-cli` step in one workflow file's text and, for each, the `version:` value its
 * `with:` block sets (or null when none is set). A step's block runs from its `- uses:` line until the next
 * line whose indentation is less than or equal to that of the `- uses:` line (the next step or the end of the
 * steps list), so a `version:` belonging to a later step is never miscredited to this one.
 * @param {string} text
 * @returns {{line: number, version: string|null}[]}
 */
export function findSetupCliPins(text) {
  const lines = String(text).split(/\r?\n/);
  const steps = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.includes(SETUP_CLI) || !/^\s*-\s+uses:/.test(line)) continue;
    const stepIndent = line.search(/\S/);
    let version = null;
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j];
      if (next.trim() === "" || next.trim().startsWith("#")) continue;
      // Dedent to the step marker (or shallower) ends this step's block.
      if (next.search(/\S/) <= stepIndent) break;
      const m = next.match(/^\s*version:\s*(.*?)\s*(?:#.*)?$/);
      if (m) {
        version = m[1].replace(/^["']|["']$/g, "").trim();
        break;
      }
    }
    steps.push({ line: i + 1, version });
  }
  return steps;
}

/**
 * Pure verdict over a set of workflow files: does every `supabase/setup-cli` step pin an exact version?
 * @param {{name: string, text: string}[]} files
 * @returns {{ok: boolean, reasons: string[], stepsChecked: number}}
 */
export function assertCliPinned(files) {
  const reasons = [];
  let stepsChecked = 0;
  for (const { name, text } of files) {
    for (const step of findSetupCliPins(text)) {
      stepsChecked++;
      if (step.version === null) {
        reasons.push(`${name}:${step.line} — \`${SETUP_CLI}\` sets no \`version:\`, so the CLI floats; pin an exact version (e.g. 3.2.0)`);
      } else if (!EXACT_VERSION.test(step.version)) {
        reasons.push(`${name}:${step.line} — \`${SETUP_CLI}\` uses \`version: ${step.version}\`, which floats; pin an exact X.Y.Z version (e.g. 3.2.0)`);
      }
    }
  }
  return { ok: reasons.length === 0, reasons, stepsChecked };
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

if (process.argv[1] && process.argv[1].replace(/\\/g, "/").endsWith("/scripts/check-workflow-cli-pins.mjs")) {
  const args = parseArgs(process.argv);
  const dir = args.dir || ".github/workflows";
  let files;
  try {
    files = readWorkflows(dir);
  } catch (err) {
    console.error(`CLI-PIN FAIL: cannot read workflows in ${dir} (${err.code || err.message}).`);
    process.exit(1);
  }
  const verdict = assertCliPinned(files);
  if (verdict.ok) {
    console.error(`cli-pin verified: all ${verdict.stepsChecked} \`${SETUP_CLI}\` step(s) in ${dir} pin an exact version.`);
    process.exit(0);
  }
  console.error(`CLI-PIN FAIL — a floating Supabase CLI can drift its output and break the deploy (ADR-0047/0048):\n - ${verdict.reasons.join("\n - ")}`);
  process.exit(1);
}
