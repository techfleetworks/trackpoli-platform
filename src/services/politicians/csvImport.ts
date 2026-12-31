import { isHttpUrl } from "@/lib/urlSafety";
import type { CreatePoliticianInput } from "./createPolitician";
import { findLikelyDuplicates, normalize } from "./duplicateDetection";
import type { PoliticianLevel, PoliticianRecord, Pronoun } from "./politicianTypes";

// CSV import pipeline seam (Epic 6 / ADMIN_BUILD_SPEC §4.10, acceptance 6.3). Pure logic (no React/DOM/Node
// file I/O — it takes the already-read file TEXT, so it is unit-testable and the browser owns the file read)
// plus the single async entry point the screen calls to commit. Like the editor seams (ADR-0054–0060), the
// SIGNATURE is the contract: today it parses, validates, classifies and de-duplicates a batch and, on commit,
// returns a change-set WITHOUT persisting; the Phase 2 Supabase body (writing import_batches / import_rows and
// the draft politician records) replaces commitImportBatch behind the same signature with no caller change.
//
// The pipeline is the §4.10 spec: Upload → Validate & preview → De-duplicate → Commit. Every data row is
// classified New / Update / Flag. Flagged rows are HELD BACK (never committed); committed rows land as DRAFTS;
// nothing is ever auto-published (§1, §4.10). The create-vs-update-vs-flag semantics are a §8 governance
// decision recorded in ADR-0061:
//   - Flag  — the row cannot be safely imported unattended: a missing/invalid required field, a missing or
//             invalid primary SOURCE, an AMBIGUOUS ("possible") duplicate that needs a human, a duplicate of
//             another row in the same file, or a cell that looks like a spreadsheet formula (CSV injection).
//   - Update — a clean row whose identity STRONGLY matches exactly one existing record (updates that draft).
//   - New   — a clean row that matches no existing record.
//
// Security (owasp-secure-coding-bdd, threat-modelled in ADR-0061): the CSV is UNTRUSTED input. The parser is
// bounded (row cap, no catastrophic backtracking — a single linear scan), cells are returned as plain strings
// (rendered as text by React, never as HTML), a primary source must be a real http(s) URL (shared url-safety
// guard, ADR-0060), a pronoun is NEVER inferred from a name (§5 — an unrecognised pronoun flags the row), and
// a formula-trigger cell (= + - @ TAB CR) is flagged so a dangerous value cannot be committed and later
// re-exported into a spreadsheet as a live formula (CSV injection, OWASP).

/** Hard cap on data rows in one import (DoS guard, enforced after parsing). */
export const MAX_IMPORT_ROWS = 1000;

/** Hard cap on the raw file size in characters, enforced BEFORE parsing, so a pathological file cannot be
 *  materialised into memory at all. Generous for ~1000 rows of politician data; the UI also checks the file's
 *  byte size before reading it (defense in depth). */
export const MAX_IMPORT_CHARS = 5_000_000;

/** The file-size cap (bytes) the UI checks before even reading the file, mirroring MAX_IMPORT_CHARS. */
export const MAX_IMPORT_BYTES = 5_000_000;

/** The canonical import columns and the header aliases that map to each. Header matching is case-insensitive
 *  and ignores surrounding whitespace, underscores vs spaces, and a trailing "*". */
const COLUMN_ALIASES: Readonly<Record<string, readonly string[]>> = {
  fullName: ["full name", "name", "full_name", "politician"],
  office: ["office", "position", "role"],
  level: ["level", "tier"],
  constituency: ["constituency", "seat", "district"],
  state: ["state"],
  lga: ["lga", "local government area", "local government"],
  pronoun: ["pronoun", "pronouns"],
  primarySourceUrl: ["primary source url", "source url", "source", "primary source", "primary_source_url"],
};

/** Required columns — the header must carry one alias of each, or the whole batch is a fatal error. */
const REQUIRED_COLUMNS: readonly (keyof typeof COLUMN_ALIASES)[] = ["fullName", "office", "constituency", "state"];

/** The per-row action (mirrors the `import_rows.action` enum: new|update|flag — §2). */
export type ImportAction = "new" | "update" | "flag";

export interface ImportRowPreview {
  /** 1-based data-row number (the header is not counted), for the preview and error messages. */
  readonly rowNumber: number;
  /** The mapped column→value cells (canonical keys), kept raw for display and the Phase-2 `raw jsonb`. */
  readonly cells: Readonly<Record<string, string>>;
  /** The mapped draft input when the row is importable (New/Update); undefined when it is flagged unmappable. */
  readonly input?: CreatePoliticianInput;
  readonly action: ImportAction;
  /** For an Update: the slug of the existing record this row would update (`import_rows.match_politician_id`). */
  readonly matchSlug?: string;
  /** Plain-language reasons the row is flagged (empty for New/Update). */
  readonly flagReasons: readonly string[];
}

export interface ImportBatchCounts {
  readonly total: number;
  readonly new: number;
  readonly update: number;
  readonly flag: number;
}

export interface ImportBatchPreview {
  /** The canonical columns recognised in the header, in file order. */
  readonly columns: readonly string[];
  /** Header columns that matched no known alias (ignored on import; surfaced so the admin can tell). */
  readonly unknownColumns: readonly string[];
  readonly rows: readonly ImportRowPreview[];
  readonly counts: ImportBatchCounts;
  /** Set when the whole batch cannot be processed (empty file, missing required column, too many rows, …). */
  readonly fatalError?: string;
}

// ---------------------------------------------------------------------------------------------------------
// CSV parsing — a bounded RFC-4180-ish single-pass scanner.
// ---------------------------------------------------------------------------------------------------------

export interface ParsedCsv {
  readonly header: readonly string[];
  readonly rows: readonly (readonly string[])[];
}

/**
 * Parse CSV text into a header row + data rows. Handles quoted fields, embedded commas, embedded quotes
 * (doubled ""), embedded newlines inside quotes, CRLF or LF line endings, and a leading UTF-8 BOM. A single
 * linear scan over the characters — no regex, so there is no catastrophic-backtracking surface on adversarial
 * input. A trailing blank line is ignored. Returns `{ header: [], rows: [] }` for empty input.
 */
export function parseCsv(text: string): ParsedCsv {
  const stripped = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; // drop a leading BOM
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let inQuotes = false;
  let sawAnyChar = false;

  const endField = () => {
    record.push(field);
    field = "";
  };
  const endRecord = () => {
    record.push(field);
    field = "";
    records.push(record);
    record = [];
  };

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i];
    sawAnyChar = true;
    if (inQuotes) {
      if (ch === '"') {
        if (stripped[i + 1] === '"') {
          field += '"';
          i++; // consume the escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      endField();
    } else if (ch === "\n") {
      endRecord();
    } else if (ch === "\r") {
      if (stripped[i + 1] === "\n") i++; // CRLF → one line break
      endRecord();
    } else {
      field += ch;
    }
  }
  // Flush the final record unless the file ended exactly on a line break with nothing after it.
  if (field !== "" || record.length > 0 || (sawAnyChar && stripped[stripped.length - 1] !== "\n" && stripped[stripped.length - 1] !== "\r")) {
    endRecord();
  }

  // Drop every truly-blank line (a record that is a single empty field): a blank line carries no politician,
  // so skipping it is standard CSV behaviour and avoids a phantom empty row. A line of empty-but-separated
  // cells (e.g. ",,,") is NOT blank — it parses to several empty fields and is kept, so the classifier flags it
  // for its missing required fields rather than silently dropping a row the admin actually typed.
  const nonEmpty = records.filter((r) => !(r.length === 1 && r[0] === ""));
  if (nonEmpty.length === 0) return { header: [], rows: [] };
  const [header, ...rows] = nonEmpty;
  return { header, rows };
}

// ---------------------------------------------------------------------------------------------------------
// Security + mapping helpers.
// ---------------------------------------------------------------------------------------------------------

/** Characters that, at the START of a cell, make a spreadsheet treat the value as a live formula on open —
 *  the CSV-injection vector (OWASP). A tab or carriage return can also lead a formula. */
const FORMULA_TRIGGERS = new Set(["=", "+", "-", "@", "\t", "\r"]);

/**
 * True when a cell would be interpreted as a formula if the committed data were later exported and opened in a
 * spreadsheet. Tests the first character of the raw cell (NOT trimmed of a leading tab/CR, which are triggers
 * themselves). An empty cell is safe.
 */
export function hasFormulaInjectionRisk(cell: string): boolean {
  return cell.length > 0 && FORMULA_TRIGGERS.has(cell[0]);
}

/** Normalise a header cell for alias matching: lowercase, trim, drop a trailing "*", unify separators. */
function canonicalHeader(cell: string): string {
  return cell.trim().toLowerCase().replace(/\*+$/, "").replace(/[_\s]+/g, " ").trim();
}

/** Resolve the header row to a map from canonical field key → column index, plus the unknown columns. */
function mapHeader(header: readonly string[]): {
  readonly index: Readonly<Record<string, number>>;
  readonly columns: string[];
  readonly unknownColumns: string[];
} {
  const index: Record<string, number> = {};
  const columns: string[] = [];
  const unknownColumns: string[] = [];
  header.forEach((rawCell, i) => {
    const canon = canonicalHeader(rawCell);
    let matched: string | undefined;
    for (const [key, aliases] of Object.entries(COLUMN_ALIASES)) {
      if (aliases.includes(canon)) {
        matched = key;
        break;
      }
    }
    if (matched !== undefined && index[matched] === undefined) {
      index[matched] = i;
      columns.push(matched);
    } else {
      unknownColumns.push(rawCell.trim());
    }
  });
  return { index, columns, unknownColumns };
}

const PRONOUN_ALIASES: Readonly<Record<string, Pronoun>> = {
  "she/her": "she_her",
  "she": "she_her",
  "she_her": "she_her",
  "he/him": "he_him",
  "he": "he_him",
  "he_him": "he_him",
  "they/them": "they_them",
  "they": "they_them",
  "they_them": "they_them",
};

const LEVEL_ALIASES: Readonly<Record<string, PoliticianLevel>> = {
  federal: "federal",
  state: "state",
  lga: "lga",
};

// ---------------------------------------------------------------------------------------------------------
// Row classification.
// ---------------------------------------------------------------------------------------------------------

function cellAt(row: readonly string[], idx: number | undefined): string {
  return idx === undefined ? "" : (row[idx] ?? "").trim();
}

/**
 * Build the full import preview from the file text and the current existing records. Pure and non-mutating.
 * Parses, maps the header, and classifies every data row New/Update/Flag with its reasons and (for an Update)
 * the matched record slug, then tallies the batch counts. A whole-batch problem (empty file, a missing
 * required column, too many rows) is returned as `fatalError` with empty rows.
 */
export function buildImportPreview(
  csvText: string,
  existing: readonly PoliticianRecord[],
): ImportBatchPreview {
  const emptyCounts: ImportBatchCounts = { total: 0, new: 0, update: 0, flag: 0 };

  // DoS guard BEFORE parsing: reject an oversized file without materialising it into a string[][]. The UI also
  // checks the file's byte size before reading, so a huge file is ideally never read at all; this is the
  // authoritative backstop for any caller.
  if (csvText.length > MAX_IMPORT_CHARS) {
    return {
      columns: [],
      unknownColumns: [],
      rows: [],
      counts: emptyCounts,
      fatalError: `The file is too large to import (over ${MAX_IMPORT_CHARS.toLocaleString()} characters). Split it into smaller files.`,
    };
  }

  const parsed = parseCsv(csvText);

  if (parsed.header.length === 0) {
    return { columns: [], unknownColumns: [], rows: [], counts: emptyCounts, fatalError: "The file is empty — add a header row and at least one data row." };
  }
  const { index, columns, unknownColumns } = mapHeader(parsed.header);
  const missingRequired = REQUIRED_COLUMNS.filter((key) => index[key] === undefined);
  if (missingRequired.length > 0) {
    return {
      columns,
      unknownColumns,
      rows: [],
      counts: emptyCounts,
      fatalError: `The file is missing a required column: ${missingRequired.join(", ")}. Expected columns include full name, office, constituency and state.`,
    };
  }
  if (parsed.rows.length === 0) {
    return { columns, unknownColumns, rows: [], counts: emptyCounts, fatalError: "The file has a header but no data rows." };
  }
  if (parsed.rows.length > MAX_IMPORT_ROWS) {
    return {
      columns,
      unknownColumns,
      rows: [],
      counts: emptyCounts,
      fatalError: `The file has ${parsed.rows.length} rows, more than the ${MAX_IMPORT_ROWS}-row limit for one import. Split it into smaller files.`,
    };
  }

  // First pass: within-batch identity key per row, to catch two rows describing the same person (§4.10 flag).
  const identityOf = (row: readonly string[]): string =>
    [normalize(cellAt(row, index.fullName)), normalize(cellAt(row, index.office)), normalize(cellAt(row, index.constituency))].join("|");
  const identityCounts = new Map<string, number>();
  for (const row of parsed.rows) {
    const key = identityOf(row);
    if (key !== "||") identityCounts.set(key, (identityCounts.get(key) ?? 0) + 1);
  }

  const rows: ImportRowPreview[] = parsed.rows.map((row, i) => {
    const rowNumber = i + 1;
    const cells: Record<string, string> = {};
    for (const key of columns) cells[key] = cellAt(row, index[key]);

    const flagReasons: string[] = [];

    // 1. Ragged row (more cells than header columns) — surface it; fewer cells just read as empty.
    if (row.length > parsed.header.length) {
      flagReasons.push(`Row has ${row.length} values but the header has ${parsed.header.length} columns.`);
    }

    // 2. CSV-injection: any mapped cell that a spreadsheet would run as a formula. Scanned on the RAW (untrimmed)
    //    cell, so a leading TAB/CR — an OWASP formula trigger a spreadsheet can act on — is caught, not stripped
    //    away by the display trim.
    const formulaCols = columns.filter((key) => hasFormulaInjectionRisk(row[index[key]] ?? ""));
    if (formulaCols.length > 0) {
      flagReasons.push(`A cell starts with a spreadsheet formula character (=, +, -, @): ${formulaCols.join(", ")}. Review before importing.`);
    }

    // 3. Required identity fields.
    const fullName = cells.fullName ?? "";
    const office = cells.office ?? "";
    const constituency = cells.constituency ?? "";
    const state = cells.state ?? "";
    for (const [label, value] of [["full name", fullName], ["office", office], ["constituency", constituency], ["state", state]] as const) {
      if (value === "") flagReasons.push(`Missing required field: ${label}.`);
    }

    // 4. Level + LGA.
    const rawLevel = (cells.level ?? "").toLowerCase();
    let level: PoliticianLevel = "federal";
    if (rawLevel !== "") {
      const mapped = LEVEL_ALIASES[rawLevel];
      if (mapped === undefined) flagReasons.push(`Unrecognised level "${cells.level}" — use federal, state or lga.`);
      else level = mapped;
    }
    const lga = cells.lga ?? "";
    if (level === "lga" && lga === "") flagReasons.push("Missing Local Government Area for an LGA-level office.");

    // 5. Pronoun — never inferred from the name (§5). Blank defaults to they/them; an unknown value flags.
    const rawPronoun = (cells.pronoun ?? "").toLowerCase().replace(/\s+/g, "");
    let pronoun: Pronoun = "they_them";
    if (rawPronoun !== "") {
      const mapped = PRONOUN_ALIASES[rawPronoun];
      if (mapped === undefined) flagReasons.push(`Unrecognised pronoun "${cells.pronoun}" — use she/her, he/him or they/them. It is never guessed from the name.`);
      else pronoun = mapped;
    }

    // 6. Primary source — a record needs a real http(s) source (§5). Missing or invalid → flag ("missing source").
    const primarySourceUrl = cells.primarySourceUrl ?? "";
    if (primarySourceUrl === "") flagReasons.push("Missing primary source — a record cannot be imported without one.");
    else if (!isHttpUrl(primarySourceUrl)) flagReasons.push("Primary source is not a valid http:// or https:// URL.");

    // 7. Within-batch duplicate.
    const identity = identityOf(row);
    if (identity !== "||" && (identityCounts.get(identity) ?? 0) > 1) {
      flagReasons.push("Another row in this file describes the same person (same name, office and constituency).");
    }

    // 8. De-duplicate against existing records (§4.9 reused). Strong/exact → Update; a merely possible match is
    //    ambiguous and flags for a human.
    let matchSlug: string | undefined;
    if (fullName !== "" && office !== "") {
      const matches = findLikelyDuplicates({ fullName, office, constituency: constituency || undefined }, existing);
      const strong = matches.find((m) => m.confidence === "exact" || m.confidence === "strong");
      if (strong !== undefined) {
        matchSlug = strong.record.slug;
      } else if (matches.some((m) => m.confidence === "possible")) {
        flagReasons.push("A possible duplicate of an existing record — needs review before importing.");
      }
    }

    if (flagReasons.length > 0) {
      return { rowNumber, cells, action: "flag", flagReasons };
    }
    const input: CreatePoliticianInput = {
      fullName,
      office,
      level,
      constituency,
      state,
      ...(level === "lga" ? { lga } : {}),
      pronoun,
      primarySourceUrl,
    };
    if (matchSlug !== undefined) {
      return { rowNumber, cells, input, action: "update", matchSlug, flagReasons: [] };
    }
    return { rowNumber, cells, input, action: "new", flagReasons: [] };
  });

  const counts: ImportBatchCounts = {
    total: rows.length,
    new: rows.filter((r) => r.action === "new").length,
    update: rows.filter((r) => r.action === "update").length,
    flag: rows.filter((r) => r.action === "flag").length,
  };
  return { columns, unknownColumns, rows, counts };
}

// ---------------------------------------------------------------------------------------------------------
// Commit seam.
// ---------------------------------------------------------------------------------------------------------

export type CommitResult =
  | { readonly status: "write-path-pending"; readonly committed: number; readonly heldBack: number }
  | { readonly status: "nothing-to-commit"; readonly heldBack: number }
  | { readonly status: "error"; readonly message: string };

/**
 * Commit a previewed batch. Only New and Update rows are committed (as DRAFTS); Flagged rows are HELD BACK.
 * Today this validates the batch and returns `write-path-pending` WITHOUT persisting (the Phase 2 Supabase
 * body will write import_batches / import_rows and the draft records behind this same signature). Async and
 * carrying an `error` arm from day one so the swap needs no caller change ("every failure recovers, retries
 * or reports" — services AGENTS.md). A batch with a fatal error, or with nothing importable, never "commits".
 */
export async function commitImportBatch(preview: ImportBatchPreview): Promise<CommitResult> {
  if (preview.fatalError !== undefined) {
    return { status: "error", message: preview.fatalError };
  }
  const committed = preview.counts.new + preview.counts.update;
  const heldBack = preview.counts.flag;
  if (committed === 0) {
    return { status: "nothing-to-commit", heldBack };
  }
  // Validated and de-duplicated. Persistence is the Phase 2 write path (ADR-0061): nothing is saved yet, and
  // committed rows will land as DRAFTS — never published.
  return { status: "write-path-pending", committed, heldBack };
}
