import { describe, it, expect } from "vitest";
import {
  parseCsv,
  hasFormulaInjectionRisk,
  buildImportPreview,
  commitImportBatch,
  MAX_IMPORT_ROWS,
  type ImportBatchPreview,
} from "./csvImport";
import type { PoliticianRecord } from "./politicianTypes";

function makeRecord(over: Partial<PoliticianRecord> & Pick<PoliticianRecord, "slug" | "fullName" | "office" | "constituency">): PoliticianRecord {
  return {
    version: 1,
    pronoun: "they_them",
    level: "federal",
    state: "Anambra",
    partyAbbreviation: "APC",
    partyName: "All Progressives Congress",
    status: "published",
    verifiedAt: "2026-12-01T00:00:00Z",
    sourceCount: 1,
    hasSourceProblem: false,
    missingFields: [],
    origin: "admin",
    ...over,
  };
}

const EXISTING: PoliticianRecord[] = [
  makeRecord({ slug: "amara-okonkwo", fullName: "Amara Okonkwo", office: "Senator, Anambra Central", constituency: "Anambra Central", state: "Anambra" }),
];

const HEADER = "full_name,office,level,constituency,state,pronoun,primary_source_url";
const SOURCE = "https://assembly.example.test/record";

function preview(body: string, existing: PoliticianRecord[] = []): ImportBatchPreview {
  return buildImportPreview(`${HEADER}\n${body}`, existing);
}

describe("parseCsv", () => {
  it("parses a simple header + rows", () => {
    const { header, rows } = parseCsv("a,b,c\n1,2,3\n4,5,6");
    expect(header).toEqual(["a", "b", "c"]);
    expect(rows).toEqual([["1", "2", "3"], ["4", "5", "6"]]);
  });

  it("handles quoted fields with embedded commas", () => {
    const { rows } = parseCsv('a,b\n"Okonkwo, Amara",Senator');
    expect(rows[0]).toEqual(["Okonkwo, Amara", "Senator"]);
  });

  it("handles embedded doubled quotes", () => {
    const { rows } = parseCsv('a\n"She said ""hi"""');
    expect(rows[0]).toEqual(['She said "hi"']);
  });

  it("handles a newline inside a quoted field", () => {
    const { rows } = parseCsv('a,b\n"line1\nline2",x');
    expect(rows[0]).toEqual(["line1\nline2", "x"]);
  });

  it("handles CRLF line endings", () => {
    const { header, rows } = parseCsv("a,b\r\n1,2\r\n3,4");
    expect(header).toEqual(["a", "b"]);
    expect(rows).toEqual([["1", "2"], ["3", "4"]]);
  });

  it("strips a leading UTF-8 BOM", () => {
    const { header } = parseCsv("﻿a,b\n1,2");
    expect(header).toEqual(["a", "b"]);
  });

  it("ignores a single trailing newline", () => {
    const { rows } = parseCsv("a,b\n1,2\n");
    expect(rows).toEqual([["1", "2"]]);
  });

  it("returns empty for empty input", () => {
    expect(parseCsv("")).toEqual({ header: [], rows: [] });
  });

  it("preserves a ragged row (more values than header)", () => {
    const { rows } = parseCsv("a,b\n1,2,3");
    expect(rows[0]).toEqual(["1", "2", "3"]);
  });

  // Adversarial / robustness: the parser is a bounded single pass and must not hang, crash, or invent rows.
  it("skips blank lines anywhere, so an only-newlines file is empty", () => {
    expect(parseCsv("\n\n\n")).toEqual({ header: [], rows: [] });
    const { header, rows } = parseCsv("a,b\n\n1,2\n\n");
    expect(header).toEqual(["a", "b"]);
    expect(rows).toEqual([["1", "2"]]);
  });

  it("keeps a line of empty separated cells (not a blank line) so it can be flagged", () => {
    const { rows } = parseCsv("a,b,c\n,,");
    expect(rows).toEqual([["", "", ""]]);
  });

  it("handles an unterminated quote without hanging — captures the rest as the field", () => {
    const { rows } = parseCsv('a,b\n"open,still open');
    expect(rows[0]).toEqual(["open,still open"]);
  });

  it("handles a large single field in linear time", () => {
    const big = "x".repeat(200000);
    const { rows } = parseCsv("h\n" + big);
    expect(rows[0][0].length).toBe(200000);
  });
});

describe("hasFormulaInjectionRisk", () => {
  it("flags every spreadsheet-formula trigger at the start of a cell", () => {
    for (const c of ["=1+1", "+1", "-1", "@SUM(A1)", "\tcmd", "\rcmd", "=cmd|'/C calc'!A0"]) {
      expect(hasFormulaInjectionRisk(c)).toBe(true);
    }
  });
  it("does not flag ordinary values, empty cells, or URLs", () => {
    for (const c of ["", "Amara Okonkwo", "O'Brien", "https://x.test", "Senator, Anambra", "2026"]) {
      expect(hasFormulaInjectionRisk(c)).toBe(false);
    }
  });
});

describe("buildImportPreview — fatal batch errors", () => {
  it("empty file", () => {
    expect(buildImportPreview("", []).fatalError).toMatch(/empty/i);
  });
  it("missing a required column", () => {
    const p = buildImportPreview("full_name,office\nAmara,Senator", []);
    expect(p.fatalError).toMatch(/required column/i);
  });
  it("header but no data rows", () => {
    expect(buildImportPreview(HEADER, []).fatalError).toMatch(/no data rows/i);
  });
  it("too many rows", () => {
    const body = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `P${i},Office,federal,Seat,State,,${SOURCE}`).join("\n");
    expect(preview(body).fatalError).toMatch(/limit/i);
  });
  it("rejects an oversized file BEFORE parsing (DoS guard)", () => {
    const huge = "full_name,office,constituency,state\n" + "x".repeat(5_000_001);
    const p = buildImportPreview(huge, []);
    expect(p.fatalError).toMatch(/too large/i);
    expect(p.rows).toEqual([]);
  });
});

describe("buildImportPreview — classification", () => {
  it("New: a clean row that matches nothing", () => {
    const p = preview(`Bola Adeyemi,Governor,state,Lagos East,Lagos,he/him,${SOURCE}`);
    expect(p.rows[0].action).toBe("new");
    expect(p.rows[0].flagReasons).toEqual([]);
    expect(p.rows[0].input?.pronoun).toBe("he_him");
    expect(p.counts).toEqual({ total: 1, new: 1, update: 0, flag: 0 });
  });

  it("Update: a clean row that strongly matches an existing record (office has an embedded comma, quoted)", () => {
    const p = preview(`Amara Okonkwo,"Senator, Anambra Central",federal,Anambra Central,Anambra,she/her,${SOURCE}`, EXISTING);
    const row = p.rows[0];
    expect(row.action).toBe("update");
    expect(row.matchSlug).toBe("amara-okonkwo");
    expect(row.cells.office).toBe("Senator, Anambra Central");
  });

  it("Flag: missing primary source", () => {
    const p = preview(`Ngozi Eze,Senator,federal,Imo North,Imo,she/her,`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/missing primary source/i);
  });

  it("Flag: invalid (non-http) source — the shared url-safety allowlist", () => {
    const p = preview(`Ngozi Eze,Senator,federal,Imo North,Imo,she/her,javascript:alert(1)`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/not a valid http/i);
  });

  it("Flag: a missing required identity field", () => {
    const p = preview(`,Senator,federal,Imo North,Imo,she/her,${SOURCE}`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/missing required field: full name/i);
  });

  it("Flag: an unrecognised pronoun is never guessed from the name", () => {
    const p = preview(`Amara Feminine Name,Senator,federal,Kano North,Kano,lady,${SOURCE}`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/unrecognised pronoun/i);
  });

  it("blank pronoun defaults to they/them (not inferred) and does not flag", () => {
    const p = preview(`Amara Feminine Name,Senator,federal,Kano North,Kano,,${SOURCE}`);
    expect(p.rows[0].action).toBe("new");
    expect(p.rows[0].input?.pronoun).toBe("they_them");
  });

  it("Flag: an LGA-level office with no LGA", () => {
    const p = preview(`Chidi Nwosu,Chairman,lga,Nsukka,Enugu,he/him,${SOURCE}`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/local government area/i);
  });

  it("Flag: a possible (ambiguous) duplicate needs review", () => {
    // "Amira Okonkmo" is a near-miss of "Amara Okonkwo" with a different office → a possible match, not strong.
    const p = preview(`Amira Okonkmo,Local Councillor,lga,Onitsha,Anambra,they/them,${SOURCE}`, EXISTING);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/possible duplicate/i);
  });

  it("Flag: two rows in the same file describe the same person", () => {
    const body = `Tunde Bello,Senator,federal,Oyo North,Oyo,he/him,${SOURCE}\nTunde Bello,Senator,federal,Oyo North,Oyo,he/him,${SOURCE}`;
    const p = preview(body);
    expect(p.rows.every((r) => r.action === "flag")).toBe(true);
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/same person/i);
  });

  it("Flag: a cell that looks like a spreadsheet formula (CSV injection)", () => {
    const p = preview(`=HYPERLINK("http://evil"),Senator,federal,Imo North,Imo,she/her,${SOURCE}`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/formula character/i);
  });

  it("Flag: a RAW leading tab/CR formula trigger is caught through the pipeline, not stripped by the display trim", () => {
    // The office cell is a quoted field whose first character is a TAB, then "=cmd" — an OWASP CSV-injection
    // lead-in a spreadsheet would act on. It must be flagged even though the trimmed display value hides the tab.
    const p = preview(`Ada Obi,"\t=cmd()",federal,Imo North,Imo,she/her,${SOURCE}`);
    expect(p.rows[0].action).toBe("flag");
    expect(p.rows[0].flagReasons.join(" ")).toMatch(/formula character/i);
  });

  it("surfaces unknown columns without failing", () => {
    const p = buildImportPreview(`${HEADER},nickname\nBola,Gov,state,Seat,Lagos,he/him,${SOURCE},BJ`, []);
    expect(p.unknownColumns).toContain("nickname");
    expect(p.rows[0].action).toBe("new");
  });
});

describe("commitImportBatch", () => {
  it("returns write-path-pending with committed + held-back counts, never persisting", async () => {
    const p = preview(`Bola Adeyemi,Governor,state,Lagos East,Lagos,he/him,${SOURCE}\nNgozi Eze,Senator,federal,Imo North,Imo,she/her,`);
    const r = await commitImportBatch(p);
    expect(r).toEqual({ status: "write-path-pending", committed: 1, heldBack: 1 });
  });

  it("returns nothing-to-commit when every row is flagged", async () => {
    const p = preview(`Ngozi Eze,Senator,federal,Imo North,Imo,she/her,`);
    const r = await commitImportBatch(p);
    expect(r).toEqual({ status: "nothing-to-commit", heldBack: 1 });
  });

  it("returns error for a batch with a fatal error", async () => {
    const r = await commitImportBatch(buildImportPreview("", []));
    expect(r.status).toBe("error");
  });
});
