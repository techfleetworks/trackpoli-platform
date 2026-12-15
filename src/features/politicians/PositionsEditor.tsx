"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  emptyPositionRow,
  emptyPositionQuote,
  publishBlockers,
  savePositionsDraft,
  type PositionRow,
  type PositionQuote,
  type PositionRowErrors,
  type PositionQuoteErrors,
  type PositionsErrors,
  type FactOrOpinion,
} from "@/services/politicians/positionsEditor";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import { POSITIONS_EDITOR, PUBLISH_BLOCKER_COPY, FACT_OPINION_OPTIONS } from "./positionsEditorMessages";

// The Positions editor (§4.6) — a NESTED claim CRUD built on the per-claim trust pattern the Promises editor
// fixed (ADR-0056). Each position (issue + plain stance + fact/opinion) carries 0..n sourced, dated quotes.
// All validation and the §4.6 publish rules (a dated, sourced quote is required to publish; a row withheld as
// "no verified position yet" is blocked) live in the service (src/services/politicians/positionsEditor.ts);
// this component is presentation + local row state, and calls the savePositionsDraft write seam. A clean save
// shows the honest "validated but not saved yet" notice — persistence is the Phase 2 write path, so it never
// claims a save occurred. Every control has a visible, associated label (universal-accessibility-wcag).

const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const textareaClass = cn(
  "w-full rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none",
  "focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

function QuoteRow({
  quote,
  index,
  errors,
  disabled,
  onChange,
  onRemove,
}: {
  quote: PositionQuote;
  index: number;
  errors: PositionQuoteErrors;
  disabled: boolean;
  onChange: (next: PositionQuote) => void;
  onRemove: () => void;
}) {
  const quoteId = React.useId();
  const set = <K extends keyof PositionQuote>(key: K, value: PositionQuote[K]) =>
    onChange({ ...quote, [key]: value });

  return (
    <li className="flex flex-col gap-3 rounded-[8px] border border-border bg-background p-3">
      <div className="flex items-start justify-between gap-3">
        <h5 className={cn(bodySmall, "font-medium text-muted-foreground")}>Quote {index + 1}</h5>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRemove}
          disabled={disabled}
          className="text-muted-foreground"
        >
          <Trash2 size={16} aria-hidden="true" />
          {POSITIONS_EDITOR.quotes.remove}
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={quoteId}>{POSITIONS_EDITOR.quotes.fields.quote.label}</Label>
        <textarea
          id={quoteId}
          value={quote.quote}
          onChange={(e) => set("quote", e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder={POSITIONS_EDITOR.quotes.fields.quote.placeholder}
          aria-invalid={errors.quote ? true : undefined}
          aria-describedby={errors.quote ? `${quoteId}-error` : undefined}
          className={cn(textareaClass, errors.quote && "border-destructive")}
        />
        {errors.quote ? (
          <p id={`${quoteId}-error`} className={cn(bodySmall, "text-destructive")}>
            {POSITIONS_EDITOR.quotes.requiredQuote}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <FormField
          type="url"
          inputMode="url"
          label={POSITIONS_EDITOR.quotes.fields.sourceUrl.label}
          placeholder={POSITIONS_EDITOR.quotes.fields.sourceUrl.placeholder}
          value={quote.sourceUrl}
          disabled={disabled}
          error={errors.source ? POSITIONS_EDITOR.quotes.badUrl : undefined}
          onChange={(e) => set("sourceUrl", e.target.value)}
          containerClassName="min-w-[16rem] flex-1"
        />
        <FormField
          type="date"
          label={POSITIONS_EDITOR.quotes.fields.date.label}
          value={quote.date}
          disabled={disabled}
          onChange={(e) => set("date", e.target.value)}
          containerClassName="min-w-[11rem]"
        />
      </div>
    </li>
  );
}

function PositionRowCard({
  row,
  index,
  errors,
  onChange,
  onRemove,
}: {
  row: PositionRow;
  index: number;
  errors: PositionRowErrors;
  onChange: (next: PositionRow) => void;
  onRemove: () => void;
}) {
  const issueId = React.useId();
  const stanceId = React.useId();
  const factId = React.useId();
  const set = <K extends keyof PositionRow>(key: K, value: PositionRow[K]) => onChange({ ...row, [key]: value });
  const blockers = publishBlockers(row);
  const withheld = row.noVerifiedPosition;
  const quoteErrors = errors.quotes ?? {};

  function updateQuote(id: string, next: PositionQuote) {
    set(
      "quotes",
      row.quotes.map((q) => (q.id === id ? next : q)),
    );
  }
  function addQuote() {
    set("quotes", [...row.quotes, emptyPositionQuote()]);
  }
  function removeQuote(id: string) {
    set(
      "quotes",
      row.quotes.filter((q) => q.id !== id),
    );
  }

  return (
    <li className="flex flex-col gap-4 rounded-[8px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className={cn(bodySmall, "font-medium text-muted-foreground")}>Position {index + 1}</h4>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground">
          <Trash2 size={16} aria-hidden="true" />
          {POSITIONS_EDITOR.removePosition}
        </Button>
      </div>

      <FormField
        label={POSITIONS_EDITOR.fields.issue.label}
        placeholder={POSITIONS_EDITOR.fields.issue.placeholder}
        value={row.issue}
        error={errors.issue ? POSITIONS_EDITOR.requiredIssue : undefined}
        onChange={(e) => set("issue", e.target.value)}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={stanceId}>{POSITIONS_EDITOR.fields.stancePlain.label}</Label>
        <textarea
          id={stanceId}
          value={row.stancePlain}
          onChange={(e) => set("stancePlain", e.target.value)}
          disabled={withheld}
          rows={2}
          placeholder={POSITIONS_EDITOR.fields.stancePlain.placeholder}
          aria-invalid={errors.stancePlain ? true : undefined}
          aria-describedby={errors.stancePlain ? `${stanceId}-error` : undefined}
          className={cn(textareaClass, errors.stancePlain && "border-destructive")}
        />
        {errors.stancePlain ? (
          <p id={`${stanceId}-error`} className={cn(bodySmall, "text-destructive")}>
            {POSITIONS_EDITOR.requiredStance}
          </p>
        ) : null}
      </div>

      <div className="flex min-w-[10rem] flex-col gap-1.5">
        <Label htmlFor={factId}>{POSITIONS_EDITOR.fields.factOrOpinion.label}</Label>
        <Select
          value={row.factOrOpinion}
          onValueChange={(v) => set("factOrOpinion", v as FactOrOpinion)}
          disabled={withheld}
        >
          <SelectTrigger id={factId} className="w-full max-w-[14rem]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FACT_OPINION_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className={cn(bodySmall, "max-w-[24rem] text-muted-foreground")}>{POSITIONS_EDITOR.factOpinionNote}</p>
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={row.noVerifiedPosition}
          onCheckedChange={(checked) => set("noVerifiedPosition", checked)}
          aria-label={`${POSITIONS_EDITOR.noVerifiedPosition.label} — ${POSITIONS_EDITOR.fields.issue.label} ${index + 1}`}
          id={`${issueId}-noverified`}
        />
        <Label htmlFor={`${issueId}-noverified`}>{POSITIONS_EDITOR.noVerifiedPosition.label}</Label>
      </div>

      <fieldset
        disabled={withheld}
        className="flex flex-col gap-3 border-0 p-0 disabled:opacity-60"
        aria-label={POSITIONS_EDITOR.quotes.heading}
      >
        <span className={cn(bodySmall, "font-medium text-muted-foreground")}>{POSITIONS_EDITOR.quotes.heading}</span>
        {row.quotes.length === 0 ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{POSITIONS_EDITOR.quotes.empty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {row.quotes.map((q, qi) => (
              <QuoteRow
                key={q.id}
                quote={q}
                index={qi}
                errors={quoteErrors[q.id] ?? {}}
                disabled={withheld}
                onChange={(next) => updateQuote(q.id, next)}
                onRemove={() => removeQuote(q.id)}
              />
            ))}
          </ul>
        )}
        <div>
          <Button type="button" variant="outline" size="sm" onClick={addQuote} disabled={withheld}>
            {POSITIONS_EDITOR.quotes.add}
          </Button>
        </div>
      </fieldset>

      <div aria-live="polite">
        {blockers.length === 0 ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{POSITIONS_EDITOR.publishable}</p>
        ) : (
          <div className={cn(bodySmall, "flex flex-col gap-1 text-muted-foreground")}>
            <span className="font-medium">{POSITIONS_EDITOR.notPublishable}</span>
            <ul className="flex flex-col gap-0.5 pl-4">
              {blockers.map((b) => (
                <li key={b} className="list-disc">
                  {PUBLISH_BLOCKER_COPY[b] ?? b}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </li>
  );
}

export function PositionsEditor({ record: _record }: { record: PoliticianRecord }) {
  // The list projection does not carry the record's positions; the full set loads with the record in Phase 2.
  // The editor starts empty and the admin adds rows. `_record` is kept in the signature for the Phase 2 seam.
  const [rows, setRows] = React.useState<readonly PositionRow[]>([]);
  const [errors, setErrors] = React.useState<PositionsErrors>({});
  const [saved, setSaved] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  function updateRow(id: string, next: PositionRow) {
    setRows((prev) => prev.map((r) => (r.id === id ? next : r)));
    setSaved(false);
  }
  function addRow() {
    setRows((prev) => [...prev, emptyPositionRow()]);
    setSaved(false);
  }
  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    setSaved(false);
  }

  async function submit() {
    setPending(true);
    setErrors({});
    setFormError(null);
    setSaved(false);
    try {
      const outcome = await savePositionsDraft(rows);
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        return;
      }
      if (outcome.status === "error") {
        setFormError(outcome.message || POSITIONS_EDITOR.error);
        return;
      }
      setSaved(true);
    } catch {
      // Backstop: a thrown rejection from the (future) write path must surface, never hang the form.
      setFormError(POSITIONS_EDITOR.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="positions-editor-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h3 id="positions-editor-heading" className={cn(titleMedium, "text-foreground")}>
          {POSITIONS_EDITOR.heading}
        </h3>
        <p className="text-muted-foreground">{POSITIONS_EDITOR.description}</p>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {saved ? (
        <Alert>
          <AlertTitle>{POSITIONS_EDITOR.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{POSITIONS_EDITOR.pendingWritePath.body}</AlertDescription>
        </Alert>
      ) : null}

      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {rows.length === 0 ? (
          <p className="text-muted-foreground">{POSITIONS_EDITOR.empty}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <PositionRowCard
                key={r.id}
                row={r}
                index={i}
                errors={errors[r.id] ?? {}}
                onChange={(next) => updateRow(r.id, next)}
                onRemove={() => removeRow(r.id)}
              />
            ))}
          </ul>
        )}

        <div className="flex flex-wrap gap-3">
          <Button type="button" variant="outline" onClick={addRow}>
            {POSITIONS_EDITOR.addPosition}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? POSITIONS_EDITOR.pending : POSITIONS_EDITOR.save}
          </Button>
        </div>
      </form>
    </section>
  );
}
