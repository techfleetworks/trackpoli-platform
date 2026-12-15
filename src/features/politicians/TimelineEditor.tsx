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
  emptyTimelineRow,
  publishBlockers,
  saveTimelineDraft,
  type TimelineRow,
  type TimelineRowErrors,
  type TimelineErrors,
  type TimelineEventType,
} from "@/services/politicians/timelineEditor";
import type { PoliticianRecord, FactOrOpinion } from "@/services/politicians/politicianTypes";
import {
  TIMELINE_EDITOR,
  PUBLISH_BLOCKER_COPY,
  EVENT_TYPE_OPTIONS,
  FACT_OPINION_OPTIONS,
} from "./timelineEditorMessages";

// The Timeline / Career editor (§4.7) — a multi-row CRUD list reusing the per-claim trust pattern the Promises
// editor fixed (ADR-0056). Each event carries a when-label, a sort date, a type, a description, a fact/opinion
// marker, a dated source, and a reader-facing "worth checking" flag. All validation and the §4.7 publish rules
// (a dated source is required to publish; worth-checking does NOT block publishing) live in the service
// (src/services/politicians/timelineEditor.ts); this component is presentation + local row state, and calls the
// saveTimelineDraft write seam. A clean save shows the honest "validated but not saved yet" notice — persistence
// is the Phase 2 write path, so it never claims a save occurred. Every control has a visible, associated label
// (universal-accessibility-wcag).

const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const textareaClass = cn(
  "w-full rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none",
  "focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

function TimelineRowCard({
  row,
  index,
  errors,
  onChange,
  onRemove,
}: {
  row: TimelineRow;
  index: number;
  errors: TimelineRowErrors;
  onChange: (next: TimelineRow) => void;
  onRemove: () => void;
}) {
  const eventId = React.useId();
  const typeId = React.useId();
  const factId = React.useId();
  const set = <K extends keyof TimelineRow>(key: K, value: TimelineRow[K]) => onChange({ ...row, [key]: value });
  const blockers = publishBlockers(row);

  return (
    <li className="flex flex-col gap-4 rounded-[8px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className={cn(bodySmall, "font-medium text-muted-foreground")}>Event {index + 1}</h4>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground">
          <Trash2 size={16} aria-hidden="true" />
          {TIMELINE_EDITOR.remove}
        </Button>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <FormField
          label={TIMELINE_EDITOR.fields.whenLabel.label}
          placeholder={TIMELINE_EDITOR.fields.whenLabel.placeholder}
          value={row.whenLabel}
          error={errors.whenLabel ? TIMELINE_EDITOR.requiredWhen : undefined}
          onChange={(e) => set("whenLabel", e.target.value)}
          containerClassName="min-w-[12rem] flex-1"
        />
        <div className="flex min-w-[12rem] flex-col gap-1.5">
          <Label htmlFor={typeId}>{TIMELINE_EDITOR.fields.type.label}</Label>
          <Select value={row.type} onValueChange={(v) => set("type", v as TimelineEventType)}>
            <SelectTrigger id={typeId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENT_TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={eventId}>{TIMELINE_EDITOR.fields.event.label}</Label>
        <textarea
          id={eventId}
          value={row.event}
          onChange={(e) => set("event", e.target.value)}
          rows={2}
          placeholder={TIMELINE_EDITOR.fields.event.placeholder}
          aria-invalid={errors.event ? true : undefined}
          aria-describedby={errors.event ? `${eventId}-error` : undefined}
          className={cn(textareaClass, errors.event && "border-destructive")}
        />
        {errors.event ? (
          <p id={`${eventId}-error`} className={cn(bodySmall, "text-destructive")}>
            {TIMELINE_EDITOR.requiredEvent}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div className="flex min-w-[10rem] flex-col gap-1.5">
          <Label htmlFor={factId}>{TIMELINE_EDITOR.fields.factOrOpinion.label}</Label>
          <Select value={row.factOrOpinion} onValueChange={(v) => set("factOrOpinion", v as FactOrOpinion)}>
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
        </div>
        <FormField
          type="date"
          label={TIMELINE_EDITOR.fields.whenSort.label}
          hint={TIMELINE_EDITOR.fields.whenSort.hint}
          value={row.whenSort}
          onChange={(e) => set("whenSort", e.target.value)}
          containerClassName="min-w-[11rem]"
        />
        <FormField
          type="date"
          label={TIMELINE_EDITOR.fields.lastChecked.label}
          value={row.lastCheckedAt ?? ""}
          onChange={(e) => set("lastCheckedAt", e.target.value || undefined)}
          containerClassName="min-w-[11rem]"
        />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <FormField
          type="url"
          inputMode="url"
          label={TIMELINE_EDITOR.fields.sourceUrl.label}
          placeholder={TIMELINE_EDITOR.fields.sourceUrl.placeholder}
          value={row.source.url}
          error={errors.source ? TIMELINE_EDITOR.badUrl : undefined}
          onChange={(e) => set("source", { ...row.source, url: e.target.value })}
          containerClassName="min-w-[16rem] flex-1"
        />
        <FormField
          type="date"
          label={TIMELINE_EDITOR.fields.sourceDate.label}
          value={row.source.date}
          onChange={(e) => set("source", { ...row.source, date: e.target.value })}
          containerClassName="min-w-[11rem]"
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Switch
            checked={row.worthChecking}
            onCheckedChange={(checked) => set("worthChecking", checked)}
            aria-label={`${TIMELINE_EDITOR.worthChecking.label} — ${TIMELINE_EDITOR.fields.event.label} ${index + 1}`}
            id={`${eventId}-worth`}
          />
          <Label htmlFor={`${eventId}-worth`}>{TIMELINE_EDITOR.worthChecking.label}</Label>
        </div>
        <p className={cn(bodySmall, "max-w-[34rem] text-muted-foreground")}>{TIMELINE_EDITOR.worthChecking.hint}</p>
      </div>

      <div aria-live="polite">
        {blockers.length === 0 ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{TIMELINE_EDITOR.publishable}</p>
        ) : (
          <div className={cn(bodySmall, "flex flex-col gap-1 text-muted-foreground")}>
            <span className="font-medium">{TIMELINE_EDITOR.notPublishable}</span>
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

export function TimelineEditor({ record: _record }: { record: PoliticianRecord }) {
  // The list projection does not carry the record's timeline; the full set loads with the record in Phase 2.
  // The editor starts empty and the admin adds rows. `_record` is kept in the signature for the Phase 2 seam.
  const [rows, setRows] = React.useState<readonly TimelineRow[]>([]);
  const [errors, setErrors] = React.useState<TimelineErrors>({});
  const [saved, setSaved] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  function updateRow(id: string, next: TimelineRow) {
    setRows((prev) => prev.map((r) => (r.id === id ? next : r)));
    setSaved(false);
  }
  function addRow() {
    setRows((prev) => [...prev, emptyTimelineRow()]);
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
      const outcome = await saveTimelineDraft(rows);
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        return;
      }
      if (outcome.status === "error") {
        setFormError(outcome.message || TIMELINE_EDITOR.error);
        return;
      }
      setSaved(true);
    } catch {
      // Backstop: a thrown rejection from the (future) write path must surface, never hang the form.
      setFormError(TIMELINE_EDITOR.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="timeline-editor-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h3 id="timeline-editor-heading" className={cn(titleMedium, "text-foreground")}>
          {TIMELINE_EDITOR.heading}
        </h3>
        <p className="text-muted-foreground">{TIMELINE_EDITOR.description}</p>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {saved ? (
        <Alert>
          <AlertTitle>{TIMELINE_EDITOR.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{TIMELINE_EDITOR.pendingWritePath.body}</AlertDescription>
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
          <p className="text-muted-foreground">{TIMELINE_EDITOR.empty}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <TimelineRowCard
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
            {TIMELINE_EDITOR.addEvent}
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? TIMELINE_EDITOR.pending : TIMELINE_EDITOR.save}
          </Button>
        </div>
      </form>
    </section>
  );
}
