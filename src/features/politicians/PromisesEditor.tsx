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
  emptyPromiseRow,
  publishBlockers,
  savePromisesDraft,
  type PromiseRow,
  type PromiseRowErrors,
  type PromisesErrors,
  type PromiseStatus,
  type FactOrOpinion,
} from "@/services/politicians/promisesEditor";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import {
  PROMISES_EDITOR,
  PUBLISH_BLOCKER_COPY,
  STATUS_OPTIONS,
  FACT_OPINION_OPTIONS,
} from "./promisesEditorMessages";

// The Promises editor (§4.5) — the first multi-row claim editor, and the per-claim trust pattern the other
// claim editors reuse. A controlled CRUD list (the repo's form pattern: useState + a plain validate-on-save)
// of promise rows. All validation and the §4.5 publish rules (dated source required; is-unavailable / no-source
// blocked) live in the service (src/services/politicians/promisesEditor.ts); this component is presentation +
// local row state, and calls the savePromisesDraft write seam. A clean save shows the honest "validated but not
// saved yet" notice — persistence is the Phase 2 write path (ADR-0056), so it never claims a save occurred.
// Every control has a visible, associated label (universal-accessibility-wcag). Colour via semantic tokens only.

const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const textareaClass = cn(
  "w-full rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none",
  "focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

function PromiseRowCard({
  row,
  index,
  errors,
  onChange,
  onRemove,
}: {
  row: PromiseRow;
  index: number;
  errors: PromiseRowErrors;
  onChange: (next: PromiseRow) => void;
  onRemove: () => void;
}) {
  const textId = React.useId();
  const rationaleId = React.useId();
  const statusId = React.useId();
  const factId = React.useId();
  const set = <K extends keyof PromiseRow>(key: K, value: PromiseRow[K]) => onChange({ ...row, [key]: value });
  const statusDef = STATUS_OPTIONS.find((o) => o.value === row.status)?.definition;
  const blockers = publishBlockers(row);
  const disabled = row.isUnavailable;

  return (
    <li className="flex flex-col gap-4 rounded-[8px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className={cn(bodySmall, "font-medium text-muted-foreground")}>Promise {index + 1}</h4>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground">
          <Trash2 size={16} aria-hidden="true" />
          {PROMISES_EDITOR.remove}
        </Button>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={textId}>{PROMISES_EDITOR.fields.text.label}</Label>
        <textarea
          id={textId}
          value={row.text}
          onChange={(e) => set("text", e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder={PROMISES_EDITOR.fields.text.placeholder}
          aria-invalid={errors.text ? true : undefined}
          aria-describedby={errors.text ? `${textId}-error` : undefined}
          className={cn(textareaClass, errors.text && "border-destructive")}
        />
        {errors.text ? (
          <p id={`${textId}-error`} className={cn(bodySmall, "text-destructive")}>
            {PROMISES_EDITOR.requiredText}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div className="flex min-w-[12rem] flex-col gap-1.5">
          <Label htmlFor={statusId}>{PROMISES_EDITOR.fields.status.label}</Label>
          <Select value={row.status} onValueChange={(v) => set("status", v as PromiseStatus)} disabled={disabled}>
            <SelectTrigger id={statusId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {statusDef ? <p className={cn(bodySmall, "max-w-[18rem] text-muted-foreground")}>{statusDef}</p> : null}
        </div>

        <div className="flex min-w-[10rem] flex-col gap-1.5">
          <Label htmlFor={factId}>{PROMISES_EDITOR.fields.factOrOpinion.label}</Label>
          <Select
            value={row.factOrOpinion}
            onValueChange={(v) => set("factOrOpinion", v as FactOrOpinion)}
            disabled={disabled}
          >
            <SelectTrigger id={factId} className="w-full">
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
        </div>

        <FormField
          type="date"
          label={PROMISES_EDITOR.fields.madeDate.label}
          value={row.madeDate}
          disabled={disabled}
          onChange={(e) => set("madeDate", e.target.value)}
          containerClassName="min-w-[11rem]"
        />
        <FormField
          type="date"
          label={PROMISES_EDITOR.fields.lastChecked.label}
          value={row.lastCheckedAt ?? ""}
          disabled={disabled}
          onChange={(e) => set("lastCheckedAt", e.target.value || undefined)}
          containerClassName="min-w-[11rem]"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={rationaleId}>{PROMISES_EDITOR.fields.statusRationale.label}</Label>
        <textarea
          id={rationaleId}
          value={row.statusRationale}
          onChange={(e) => set("statusRationale", e.target.value)}
          disabled={disabled}
          rows={2}
          placeholder={PROMISES_EDITOR.fields.statusRationale.placeholder}
          className={textareaClass}
        />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <FormField
          type="url"
          inputMode="url"
          label={PROMISES_EDITOR.fields.sourceUrl.label}
          placeholder={PROMISES_EDITOR.fields.sourceUrl.placeholder}
          value={row.source.url}
          disabled={disabled}
          error={errors.source ? PROMISES_EDITOR.badUrl : undefined}
          onChange={(e) => set("source", { ...row.source, url: e.target.value })}
          containerClassName="min-w-[16rem] flex-1"
        />
        <FormField
          type="date"
          label={PROMISES_EDITOR.fields.sourceDate.label}
          value={row.source.claimDate}
          disabled={disabled}
          onChange={(e) => set("source", { ...row.source, claimDate: e.target.value })}
          containerClassName="min-w-[11rem]"
        />
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={row.isUnavailable}
          onCheckedChange={(checked) => set("isUnavailable", checked)}
          aria-label={`${PROMISES_EDITOR.markUnavailable.label} — ${PROMISES_EDITOR.fields.text.label} ${index + 1}`}
          id={`${textId}-unavailable`}
        />
        <Label htmlFor={`${textId}-unavailable`}>{PROMISES_EDITOR.markUnavailable.label}</Label>
      </div>

      <div aria-live="polite">
        {blockers.length === 0 ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{PROMISES_EDITOR.publishable}</p>
        ) : (
          <div className={cn(bodySmall, "flex flex-col gap-1 text-muted-foreground")}>
            <span className="font-medium">{PROMISES_EDITOR.notPublishable}</span>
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

export function PromisesEditor({ record: _record }: { record: PoliticianRecord }) {
  // The list projection does not carry the record's promises; the full set loads with the record in Phase 2.
  // The editor starts empty and the admin adds rows. `_record` is kept in the signature for the Phase 2 seam.
  const [rows, setRows] = React.useState<readonly PromiseRow[]>([]);
  const [errors, setErrors] = React.useState<PromisesErrors>({});
  const [saved, setSaved] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  function updateRow(id: string, next: PromiseRow) {
    setRows((prev) => prev.map((r) => (r.id === id ? next : r)));
    setSaved(false);
  }
  function addRow() {
    setRows((prev) => [...prev, emptyPromiseRow()]);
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
      const outcome = await savePromisesDraft(rows);
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        return;
      }
      if (outcome.status === "error") {
        setFormError(outcome.message || PROMISES_EDITOR.error);
        return;
      }
      setSaved(true);
    } catch {
      // Backstop: a thrown rejection from the (future) write path must surface, never hang the form.
      setFormError(PROMISES_EDITOR.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="promises-editor-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h3 id="promises-editor-heading" className={cn(titleMedium, "text-foreground")}>
          {PROMISES_EDITOR.heading}
        </h3>
        <p className="text-muted-foreground">{PROMISES_EDITOR.description}</p>
        <p className={cn(bodySmall, "text-muted-foreground")}>{PROMISES_EDITOR.statusRubricNote}</p>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {saved ? (
        <Alert>
          <AlertTitle>{PROMISES_EDITOR.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{PROMISES_EDITOR.pendingWritePath.body}</AlertDescription>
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
          <p className="text-muted-foreground">{PROMISES_EDITOR.empty}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <PromiseRowCard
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
            {PROMISES_EDITOR.addPromise}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? PROMISES_EDITOR.pending : PROMISES_EDITOR.save}
          </Button>
        </div>
      </form>
    </section>
  );
}
