# 0061. The CSV import pipeline is a pure parse→classify→de-duplicate seam, and defines the create / update / flag semantics (§4.10)

Date: 2026-12-15

## Status

Accepted. Applies the write-seam pattern (ADR-0054–0060) to the CSV import pipeline (§4.10, acceptance 6.3),
reusing the §4.9 duplicate detector and the shared URL-safety guard (ADR-0060). It also records a decision on
one of the §8 open governance questions — the exact create-vs-update-vs-flag semantics — for the team to
confirm.

## Context

§4.10 asks for a CSV import screen that runs **Upload → Validate & preview → De-duplicate → Commit**, labels
every row **New / Update / Flag**, holds flagged rows back, and lands committed rows as **drafts** (never
auto-published). The data model (§2) is `import_batches` + `import_rows` (`action enum(new|update|flag)`,
`match_politician_id`, `flag_reason`, `raw jsonb`, `committed bool`).

Forces:

- **The write path is Phase 2.** As with every editor so far, persistence (writing `import_batches`,
  `import_rows`, and the draft politician records) is deferred. A "commit" that silently did nothing would be a
  lie (skeptical-audit).
- **The CSV is untrusted input.** It arrives as a user-uploaded file. That makes it the highest-risk input in
  the admin so far: it must be parsed safely (no catastrophic backtracking, bounded size), and its cell values
  must not become an attack when displayed now or exported later (CSV/formula injection, OWASP A03).
- **The spec leaves the exact classification semantics open** (§8: "CSV create-vs-update-vs-flag exact
  semantics"). The pipeline cannot be built without pinning them down.
- **De-duplication already exists.** §4.9's `findLikelyDuplicates` is pure and ranks matches exact/strong/
  possible — the import must reuse it, not re-implement matching.

## Decision

1. **A pure service seam, `src/services/politicians/csvImport.ts`, takes the file TEXT (not a File).** The
   browser owns the file read; the service is pure and Node-testable. It exposes `parseCsv`,
   `buildImportPreview(csvText, existing)` and the async `commitImportBatch(preview)`. `commitImportBatch`
   validates and returns `write-path-pending` with committed/held-back counts WITHOUT persisting; the Phase 2
   Supabase body replaces it behind the same signature. It carries `nothing-to-commit` and `error` arms from
   day one.

2. **The create / update / flag semantics (the §8 governance decision, for the team to confirm):**
   - **Flag** (held back, never committed) when the row cannot be imported unattended: a missing/invalid
     required field (full name, office, constituency, state); a **missing or non-http(s) primary source**
     ("flag = missing source", §4.10); an **ambiguous ("possible") duplicate** of an existing record that needs
     a human; a **duplicate of another row in the same file**; a **ragged row**; or a **cell that looks like a
     spreadsheet formula** (CSV-injection guard).
   - **Update** when a clean row's identity **strongly or exactly** matches exactly one existing record (via
     `findLikelyDuplicates`); the row records that record's slug as `match_politician_id`.
   - **New** when a clean row matches no existing record.
   This makes the spec's three flag triggers — "missing source, source conflict, or likely duplicate" — concrete:
   *missing source* = no valid http(s) source; *source conflict / likely duplicate* = an ambiguous existing
   match or a within-file duplicate. A **strong** match auto-routes to Update; only an **ambiguous** match
   flags, so the human is asked only when the machine is genuinely unsure.

3. **Committed rows are drafts; nothing auto-publishes.** The commit seam only ever prepares New + Update rows
   as drafts; flagged rows are excluded. This is enforced in the service, not the UI, so a caller cannot skip it.

4. **Security controls (threat-modelled, owasp-secure-coding-bdd):**
   - **Safe parser.** `parseCsv` is a single linear character scan (quoted fields, doubled quotes, embedded
     newlines, CRLF, BOM) — no regex, so there is no catastrophic-backtracking surface on adversarial input.
   - **Bounded batch.** `MAX_IMPORT_ROWS` (1000) caps a single import so a pathological file cannot exhaust
     memory/CPU; over-cap files are a fatal error, not a hang.
   - **CSV / formula injection.** `hasFormulaInjectionRisk` flags any mapped cell beginning with `=`, `+`, `-`,
     `@`, TAB or CR, so a value that a spreadsheet would execute as a live formula on open can never be committed
     and later re-exported as one. The row is flagged (held for a human), not silently mangled.
   - **URL safety.** A primary source must pass the shared `isHttpUrl` allowlist (ADR-0060) — a `javascript:` or
     other non-http(s) value flags the row.
   - **Pronoun is never inferred.** A blank pronoun defaults to they/them; an *unrecognised* pronoun flags the
     row. A name never implies a pronoun (§5).
   - **Values render as text.** The preview renders cells through React (auto-escaped); no cell reaches an HTML
     sink.

5. **The screen replaces the `/import` placeholder** and renders the pipeline as four headed steps with a
   preview table, per-row New/Update/Flag text chips (never colour alone), the held-back count, and an honest
   "validated — not saved yet" notice.

## Consequences

- **The whole pipeline is unit-testable without a browser or a database.** `csvImport.test.ts` (30 cases)
  covers the parser edge cases, every classification branch, and the disconfirming security cases (formula
  triggers, obfuscated/non-http sources, pronoun-not-inferred); `CsvImport.test.tsx` (7 cases) drives the real
  upload path with `File` objects.
- **The Phase 2 swap is isolated** to `commitImportBatch`'s body plus the file→text read; the classification
  contract the UI depends on does not change.
- **A documented verification limit:** the NATIVE FILE INPUT cannot be driven by browser automation, so the
  upload/preview/commit flow is verified by component tests with real `File` objects rather than a browser pass.
  An axe run and a human AT pass of the rendered screen remain for the surface a11y audit.
- **An open item for the team:** the create/update/flag semantics above are a proposed governance decision
  (§8). If the team wants, e.g., a *possible* match to route to Update rather than Flag, or a different source
  policy, only the classifier thresholds change — the seam and UI do not.

## Alternatives considered

- **Add a CSV-parsing dependency (papaparse).** Rejected for this slice: a bounded, well-tested hand-written
  scanner covers the controlled admin-import format without adding supply-chain/audit surface (OWASP A06) for a
  single parser. If the real-world files prove gnarlier (quoted-field dialects, encodings), revisit.
- **Parse on upload in the browser only, no service classification.** Rejected: classification and
  de-duplication must live in the pure service so a caller cannot skip them and so they are testable (same
  dependency-direction rule as the editors).
- **Auto-commit possible duplicates as updates.** Rejected: an ambiguous match is exactly where a human must
  decide; auto-updating the wrong record is a high-blast-radius data-integrity error on an accountability
  platform.
- **Sanitise formula cells silently (prefix a quote).** Rejected in favour of flagging: silently rewriting an
  admin's data is surprising; the import columns (name/office/…) should never legitimately start with a formula
  character, so flagging for review is both safe and transparent.
