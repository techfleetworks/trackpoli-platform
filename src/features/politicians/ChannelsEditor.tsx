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
  emptyChannelRow,
  publishBlockers,
  isHowWeVerifyProvided,
  saveChannelsDraft,
  type ChannelRow,
  type ChannelRowErrors,
  type ChannelsErrors,
  type ChannelKind,
} from "@/services/politicians/channelsEditor";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import { CHANNELS_EDITOR, PUBLISH_BLOCKER_COPY, KIND_OPTIONS } from "./channelsEditorMessages";

// The Channels editor (§4.8) — a multi-row CRUD of official pages PLUS a record-level "How we verify" prose
// block, reusing the editor pattern the claim editors fixed. Unlike those, a channel has no per-item dated
// source: its trust signal is the admin-asserted "verified" flag + the how-we-verify block. All validation and
// the §4.8 publish rules (a handle/URL is required; an unverified channel is blocked from publishing) live in
// the service (src/services/politicians/channelsEditor.ts); this component is presentation + local state, and
// calls the saveChannelsDraft write seam. A clean save shows the honest "validated but not saved yet" notice —
// persistence is the Phase 2 write path, so it never claims a save occurred. Every control has a visible,
// associated label (universal-accessibility-wcag).

const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const textareaClass = cn(
  "w-full rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none",
  "focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
  "disabled:cursor-not-allowed disabled:opacity-60",
);

function ChannelRowCard({
  row,
  index,
  errors,
  onChange,
  onRemove,
}: {
  row: ChannelRow;
  index: number;
  errors: ChannelRowErrors;
  onChange: (next: ChannelRow) => void;
  onRemove: () => void;
}) {
  const kindId = React.useId();
  const handleId = React.useId();
  const set = <K extends keyof ChannelRow>(key: K, value: ChannelRow[K]) => onChange({ ...row, [key]: value });
  const blockers = publishBlockers(row);

  return (
    <li className="flex flex-col gap-4 rounded-[8px] border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <h4 className={cn(bodySmall, "font-medium text-muted-foreground")}>Channel {index + 1}</h4>
        <Button type="button" variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground">
          <Trash2 size={16} aria-hidden="true" />
          {CHANNELS_EDITOR.remove}
        </Button>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <div className="flex min-w-[12rem] flex-col gap-1.5">
          <Label htmlFor={kindId}>{CHANNELS_EDITOR.fields.kind.label}</Label>
          <Select value={row.kind} onValueChange={(v) => set("kind", v as ChannelKind)}>
            <SelectTrigger id={kindId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KIND_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <FormField
          type="text"
          inputMode="url"
          label={CHANNELS_EDITOR.fields.handleOrUrl.label}
          placeholder={CHANNELS_EDITOR.fields.handleOrUrl.placeholder}
          value={row.handleOrUrl}
          error={errors.handleOrUrl === "required" ? CHANNELS_EDITOR.requiredHandle : errors.handleOrUrl ? CHANNELS_EDITOR.badUrl : undefined}
          onChange={(e) => set("handleOrUrl", e.target.value)}
          containerClassName="min-w-[16rem] flex-1"
        />
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <Switch
            checked={row.verified}
            onCheckedChange={(checked) => set("verified", checked)}
            aria-label={`${CHANNELS_EDITOR.verified.label} — ${CHANNELS_EDITOR.fields.handleOrUrl.label} ${index + 1}`}
            id={`${handleId}-verified`}
          />
          <Label htmlFor={`${handleId}-verified`}>{CHANNELS_EDITOR.verified.label}</Label>
        </div>
        <p className={cn(bodySmall, "max-w-[34rem] text-muted-foreground")}>{CHANNELS_EDITOR.verified.hint}</p>
      </div>

      <div aria-live="polite">
        {blockers.length === 0 ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{CHANNELS_EDITOR.publishable}</p>
        ) : (
          <div className={cn(bodySmall, "flex flex-col gap-1 text-muted-foreground")}>
            <span className="font-medium">{CHANNELS_EDITOR.notPublishable}</span>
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

export function ChannelsEditor({ record: _record }: { record: PoliticianRecord }) {
  // The list projection does not carry the record's channels or how-we-verify block; the full set loads with the
  // record in Phase 2. The editor starts empty and the admin adds rows. `_record` is kept for the Phase 2 seam.
  const [rows, setRows] = React.useState<readonly ChannelRow[]>([]);
  const [howWeVerify, setHowWeVerify] = React.useState("");
  const [errors, setErrors] = React.useState<ChannelsErrors>({});
  const [saved, setSaved] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const howWeVerifyId = React.useId();

  function clearSaved() {
    setSaved(false);
  }
  function updateRow(id: string, next: ChannelRow) {
    setRows((prev) => prev.map((r) => (r.id === id ? next : r)));
    clearSaved();
  }
  function addRow() {
    setRows((prev) => [...prev, emptyChannelRow()]);
    clearSaved();
  }
  function removeRow(id: string) {
    setRows((prev) => prev.filter((r) => r.id !== id));
    clearSaved();
  }

  async function submit() {
    setPending(true);
    setErrors({});
    setFormError(null);
    setSaved(false);
    try {
      const outcome = await saveChannelsDraft({ channels: rows, howWeVerify });
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        return;
      }
      if (outcome.status === "error") {
        setFormError(outcome.message || CHANNELS_EDITOR.error);
        return;
      }
      setSaved(true);
    } catch {
      // Backstop: a thrown rejection from the (future) write path must surface, never hang the form.
      setFormError(CHANNELS_EDITOR.error);
    } finally {
      setPending(false);
    }
  }

  // Soft, section-level readiness: once there is a channel, nudge for the how-we-verify note (1.1.7 pairs them).
  const howWeVerifyMissing = rows.length > 0 && !isHowWeVerifyProvided(howWeVerify);

  return (
    <section aria-labelledby="channels-editor-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h3 id="channels-editor-heading" className={cn(titleMedium, "text-foreground")}>
          {CHANNELS_EDITOR.heading}
        </h3>
        <p className="text-muted-foreground">{CHANNELS_EDITOR.description}</p>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {saved ? (
        <Alert>
          <AlertTitle>{CHANNELS_EDITOR.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{CHANNELS_EDITOR.pendingWritePath.body}</AlertDescription>
        </Alert>
      ) : null}

      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {rows.length === 0 ? (
          <p className="text-muted-foreground">{CHANNELS_EDITOR.empty}</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {rows.map((r, i) => (
              <ChannelRowCard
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

        <div>
          <Button type="button" variant="outline" onClick={addRow}>
            {CHANNELS_EDITOR.addChannel}
          </Button>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-border pt-5">
          <Label htmlFor={howWeVerifyId}>{CHANNELS_EDITOR.howWeVerify.label}</Label>
          <p className={cn(bodySmall, "text-muted-foreground")}>{CHANNELS_EDITOR.howWeVerify.hint}</p>
          <textarea
            id={howWeVerifyId}
            value={howWeVerify}
            onChange={(e) => {
              setHowWeVerify(e.target.value);
              clearSaved();
            }}
            rows={3}
            placeholder={CHANNELS_EDITOR.howWeVerify.placeholder}
            className={textareaClass}
          />
          {howWeVerifyMissing ? (
            <p aria-live="polite" className={cn(bodySmall, "text-muted-foreground")}>
              {CHANNELS_EDITOR.howWeVerify.missingNote}
            </p>
          ) : null}
        </div>

        <div>
          <Button type="submit" disabled={pending}>
            {pending ? CHANNELS_EDITOR.pending : CHANNELS_EDITOR.save}
          </Button>
        </div>
      </form>
    </section>
  );
}
