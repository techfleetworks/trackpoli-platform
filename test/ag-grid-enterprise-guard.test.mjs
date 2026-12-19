// Discriminating tests for the "AG Grid Enterprise is forbidden (Community only)" guard
// (arch-gate.config.json, Q-C-05 / ADR-0075). Follows test/arch-gate.test.mjs: build a throwaway
// fixture dir carrying the REAL committed root config, drop a source file, and run the REAL gate
// with cwd set there. Proves the guard (a) detects every Enterprise form, (b) does not false-positive
// on Community, and (c) is load-bearing (remove it and the Enterprise import slips through).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync, mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GATE = resolve(REPO, ".claude/skills/judge-arch/scripts/arch-gate.mjs");
const REAL_CONFIG = JSON.parse(readFileSync(resolve(REPO, "arch-gate.config.json"), "utf8"));
const RULE_NAME = "AG Grid Enterprise is forbidden (Community only)";

function fixture(config, files) {
  const dir = mkdtempSync(join(tmpdir(), "ag-grid-guard-"));
  writeFileSync(join(dir, "arch-gate.config.json"), JSON.stringify(config, null, 2));
  for (const [name, body] of Object.entries(files)) {
    const p = join(dir, name);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body);
  }
  return dir;
}

function runGate(dir) {
  const res = spawnSync(process.execPath, [GATE], { cwd: dir, encoding: "utf8", timeout: 10000 });
  return { status: res.status, out: (res.stdout || "") + (res.stderr || "") };
}

const ENTERPRISE_BARE = 'import { AgGridReact } from "ag-grid-react";\nimport "ag-grid-enterprise";\nexport const Grid = () => null;\n';
const ENTERPRISE_SCOPED = 'import { ColumnsToolPanelModule } from "@ag-grid-enterprise/column-tool-panel";\nexport const x = ColumnsToolPanelModule;\n';
const ENTERPRISE_BACKTICK = "const m = import(`ag-grid-enterprise`);\nexport const x = m;\n";
// LicenseManager via a COMMUNITY package, so only the anchored setLicenseKey pattern can catch it.
const ENTERPRISE_LICENSE = 'import { LicenseManager } from "ag-grid-react";\nLicenseManager.setLicenseKey("key");\nexport const z = LicenseManager;\n';
const COMMUNITY_OK = 'import { AgGridReact } from "ag-grid-react";\nimport { ModuleRegistry } from "ag-grid-community";\nexport const Grid = () => null;\n';
// Mentions setLicenseKey but NOT on LicenseManager — must NOT false-positive after anchoring.
const UNRELATED_SETLICENSE = 'import { foo } from "ag-grid-community";\n// never call setLicenseKey from here\nfoo.setLicenseKey("x");\nexport const y = foo;\n';

test("the AG Grid Enterprise guard is present in the committed root config", () => {
  const rule = REAL_CONFIG.rules.find((r) => r.name === RULE_NAME);
  assert.ok(rule, "root arch-gate.config.json must carry the AG Grid Enterprise guard");
});

for (const [label, body] of [
  ["bare import", ENTERPRISE_BARE],
  ["scoped @ag-grid-enterprise module", ENTERPRISE_SCOPED],
  ["backtick dynamic import", ENTERPRISE_BACKTICK],
  ["LicenseManager.setLicenseKey (no enterprise import — #7 is sole detector)", ENTERPRISE_LICENSE],
]) {
  test(`detects an Enterprise ${label} under the real config (exit 1) — discriminating`, () => {
    const dir = fixture(REAL_CONFIG, { "src/components/Grid.tsx": body });
    const r = runGate(dir);
    assert.equal(r.status, 1, `enterprise ${label} must fail the gate`);
    assert.match(r.out, /AG Grid Enterprise is forbidden/);
  });
}

test("allows AG Grid Community imports (no false positive)", () => {
  const dir = fixture(REAL_CONFIG, { "src/components/Grid.tsx": COMMUNITY_OK });
  const r = runGate(dir);
  assert.equal(r.status, 0, `community imports must pass; gate said:\n${r.out}`);
});

test("does not flag setLicenseKey on an unrelated receiver or in a comment (anchored, no false positive)", () => {
  const dir = fixture(REAL_CONFIG, { "src/components/Grid.tsx": UNRELATED_SETLICENSE });
  const r = runGate(dir);
  assert.equal(r.status, 0, `an unrelated setLicenseKey must not trip the guard; gate said:\n${r.out}`);
});

test("mutation: remove the guard and the Enterprise import slips — proves the rule is load-bearing", () => {
  const stripped = { ...REAL_CONFIG, rules: REAL_CONFIG.rules.filter((r) => r.name !== RULE_NAME) };
  const dir = fixture(stripped, { "src/components/Grid.tsx": ENTERPRISE_BARE });
  const r = runGate(dir);
  assert.doesNotMatch(
    r.out,
    /AG Grid Enterprise is forbidden/,
    "with the rule removed, nothing else should catch the Enterprise import — the guard is the sole detector",
  );
});
