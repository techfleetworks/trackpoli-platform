"use client";

import * as React from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { buildImportPreview, commitImportBatch, MAX_IMPORT_BYTES, type CommitResult, type ImportBatchPreview } from "@/services/politicians/csvImport";
import { listPoliticians } from "@/services/politicians/listPoliticians";
import { CSV_IMPORT, ACTION_COPY } from "./csvImportMessages";

// The CSV import screen (§4.10, acceptance 6.3): Upload → Validate & preview → De-duplicate → Commit. All of
// the parsing, mapping, classification and de-duplication lives in the pure service
// (src/services/politicians/csvImport.ts); this component owns only the file read (the browser's job), local
// state, and presentation. A clean commit shows the honest "validated — not saved yet" notice: persistence is
// the Phase 2 write path, so it never claims an import occurred (skeptical-audit). Every control has a visible,
// associated label and the result is announced via an aria-live region (universal-accessibility-wcag).

const titleLarge =
  "text-[length:var(--md-title-large-size)] font-medium leading-[var(--md-title-large-line)] tracking-[var(--md-title-large-tracking)]";
const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";
const chipClass =
  "inline-flex items-center rounded-[8px] px-2.5 py-1 whitespace-nowrap text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]";

export function CsvImport() {
  const existing = React.useMemo(() => listPoliticians(), []);
  const [fileName, setFileName] = React.useState<string>("");
  const [preview, setPreview] = React.useState<ImportBatchPreview | null>(null);
  const [readError, setReadError] = React.useState(false);
  const [result, setResult] = React.useState<CommitResult | null>(null);
  const [committing, setCommitting] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const reset = () => {
    setFileName("");
    setPreview(null);
    setReadError(false);
    setResult(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setResult(null);
    setReadError(false);
    if (file === undefined) {
      setPreview(null);
      setFileName("");
      return;
    }
    setFileName(file.name);
    // DoS guard: reject an oversized file by its byte size BEFORE reading it into memory (the service also caps
    // the character length as the authoritative backstop).
    if (file.size > MAX_IMPORT_BYTES) {
      setPreview({ columns: [], unknownColumns: [], rows: [], counts: { total: 0, new: 0, update: 0, flag: 0 }, fatalError: CSV_IMPORT.tooLarge });
      return;
    }
    try {
      const text = await file.text();
      setPreview(buildImportPreview(text, existing));
    } catch {
      // The browser could not read the file (not a parse failure — parsing is pure and does not throw).
      setPreview(null);
      setReadError(true);
    }
  };

  const onCommit = async () => {
    if (preview === null) return;
    setCommitting(true);
    try {
      setResult(await commitImportBatch(preview));
    } catch {
      setResult({ status: "error", message: CSV_IMPORT.result.error });
    } finally {
      setCommitting(false);
    }
  };

  const committable = preview !== null && preview.fatalError === undefined && preview.counts.new + preview.counts.update > 0;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-6">
      <header className="flex flex-col gap-1">
        <h1 className={titleLarge}>{CSV_IMPORT.title}</h1>
        <p className={cn(bodySmall, "text-muted-foreground")}>{CSV_IMPORT.intro}</p>
      </header>

      {/* Step 1: Upload */}
      <section aria-labelledby="import-upload-h" className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
        <h2 id="import-upload-h" className={titleMedium}>
          {CSV_IMPORT.steps[0]}
        </h2>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="csv-file">{CSV_IMPORT.fileLabel}</Label>
          <input
            ref={inputRef}
            id="csv-file"
            type="file"
            accept=".csv,text/csv"
            onChange={onFile}
            aria-describedby="csv-file-hint"
            className={cn(
              bodySmall,
              "block w-full rounded-[8px] border border-border bg-card px-3 py-2 text-foreground",
              "file:mr-3 file:rounded-[6px] file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-secondary-foreground",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            )}
          />
          <p id="csv-file-hint" className={cn(bodySmall, "text-muted-foreground")}>
            {CSV_IMPORT.fileHint}
          </p>
        </div>
        {fileName !== "" ? (
          <div className="flex items-center gap-3">
            <span className={cn(bodySmall, "text-muted-foreground")}>{fileName}</span>
            <Button type="button" variant="ghost" size="sm" onClick={reset}>
              {CSV_IMPORT.chooseAnother}
            </Button>
          </div>
        ) : null}
      </section>

      {readError ? (
        <Alert variant="destructive">
          <AlertTitle>{CSV_IMPORT.steps[0]}</AlertTitle>
          <AlertDescription>{CSV_IMPORT.readError}</AlertDescription>
        </Alert>
      ) : null}

      {preview !== null && preview.fatalError !== undefined ? (
        <Alert variant="destructive">
          <AlertTitle>{CSV_IMPORT.steps[1]}</AlertTitle>
          <AlertDescription>{preview.fatalError}</AlertDescription>
        </Alert>
      ) : null}

      {preview !== null && preview.fatalError === undefined ? (
        <>
          {/* Step 2/3: Validate & preview / De-duplicate */}
          <section aria-labelledby="import-counts-h" className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
            <h2 id="import-counts-h" className={titleMedium}>
              {CSV_IMPORT.counts.heading}
            </h2>
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {([
                ["new", CSV_IMPORT.counts.new, preview.counts.new],
                ["update", CSV_IMPORT.counts.update, preview.counts.update],
                ["flag", CSV_IMPORT.counts.flag, preview.counts.flag],
              ] as const).map(([key, label, value]) => (
                <div key={key} className="flex flex-col gap-1 rounded-[8px] border border-border p-3">
                  <dt className={cn(bodySmall, "text-muted-foreground")}>{label}</dt>
                  <dd className={titleMedium}>{value}</dd>
                </div>
              ))}
            </dl>
            {preview.unknownColumns.length > 0 ? (
              <p className={cn(bodySmall, "text-muted-foreground")}>
                {CSV_IMPORT.unknownColumnsLabel} {preview.unknownColumns.join(", ")}
              </p>
            ) : null}
          </section>

          <section aria-labelledby="import-rows-h" className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
            <h2 id="import-rows-h" className={titleMedium}>
              {CSV_IMPORT.steps[1]}
            </h2>
            <Table>
              <TableCaption>{CSV_IMPORT.table.caption}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">{CSV_IMPORT.table.row}</TableHead>
                  <TableHead scope="col">{CSV_IMPORT.table.name}</TableHead>
                  <TableHead scope="col">{CSV_IMPORT.table.office}</TableHead>
                  <TableHead scope="col">{CSV_IMPORT.table.action}</TableHead>
                  <TableHead scope="col">{CSV_IMPORT.table.detail}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.rows.map((row) => {
                  const action = ACTION_COPY[row.action];
                  return (
                    <TableRow key={row.rowNumber}>
                      <TableCell className="text-muted-foreground">{row.rowNumber}</TableCell>
                      <TableCell>{row.cells.fullName ?? ""}</TableCell>
                      <TableCell>{row.cells.office ?? ""}</TableCell>
                      <TableCell>
                        <span className={cn(chipClass, action.className)}>{action.label}</span>
                      </TableCell>
                      <TableCell className={bodySmall}>
                        {row.flagReasons.length > 0 ? (
                          <ul className="list-disc space-y-0.5 pl-4">
                            {row.flagReasons.map((reason, i) => (
                              <li key={i}>{reason}</li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </section>

          {/* Step 4: Commit */}
          <section aria-labelledby="import-commit-h" className="flex flex-col gap-3 rounded-[12px] border border-border p-4">
            <h2 id="import-commit-h" className={titleMedium}>
              {CSV_IMPORT.steps[3]}
            </h2>
            {preview.counts.flag > 0 ? (
              <p className={cn(bodySmall, "text-muted-foreground")}>{CSV_IMPORT.commitHintHeldBack(preview.counts.flag)}</p>
            ) : null}
            <div>
              <Button type="button" onClick={onCommit} disabled={!committable || committing}>
                {CSV_IMPORT.commit}
              </Button>
            </div>
          </section>
        </>
      ) : null}

      {/* Honest result notice — persistence is deferred (Phase 2). */}
      <div aria-live="polite" className="empty:hidden">
        {result !== null ? (
          <Alert variant={result.status === "error" ? "destructive" : "default"}>
            <AlertTitle>{CSV_IMPORT.steps[3]}</AlertTitle>
            <AlertDescription>
              {result.status === "write-path-pending"
                ? CSV_IMPORT.result.pending(result.committed, result.heldBack)
                : result.status === "nothing-to-commit"
                  ? CSV_IMPORT.result.nothing(result.heldBack)
                  : result.message}
            </AlertDescription>
          </Alert>
        ) : null}
      </div>
    </div>
  );
}
