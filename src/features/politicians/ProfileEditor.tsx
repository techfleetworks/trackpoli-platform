"use client";

import * as React from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  saveProfileDraft,
  draftFromRecord,
  isPublishReady,
  profileFieldOrder,
  OPTIONAL_FIELDS,
  type ProfileDraftInput,
  type ProfileFieldErrors,
  type ProfileFieldKey,
  type FieldMeta,
} from "@/services/politicians/profileEditor";
import type { PoliticianRecord, Pronoun } from "@/services/politicians/politicianTypes";
import { isAiOrigin } from "@/services/politicians/recordOrigin";
import { errorSentence } from "./recordErrorMessages";
import { PRONOUN_OPTIONS } from "./createPoliticianMessages";
import { PROFILE_EDITOR, PROFILE_FIELDS } from "./profileEditorMessages";

// The Profile editor (§4.4) — the first editable surface and the pattern the other claim editors reuse. A
// controlled form (the repo's pattern: useState + a plain validate-on-submit) seeded from the record the detail
// page resolved. All validation and the "unavailable, not blank" / publish-ready rules live in the service
// (src/services/politicians/profileEditor.ts); this component is presentation + local form state, and calls the
// saveProfileDraft write seam. On a clean pass it shows the honest "validated but not saved yet" notice —
// persistence is the Phase 2 write path (ADR-0055), so it never claims a save occurred. Every field has a
// visible, associated label; the per-field trust controls (last-checked date, mark-unavailable) are themselves
// labelled and keyboard-operable (universal-accessibility-wcag). Colour via semantic tokens only.

const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

function isOptional(key: ProfileFieldKey): boolean {
  return OPTIONAL_FIELDS.includes(key);
}

/** One field: its value control, a last-checked date, and (for optional fields) a mark-unavailable toggle. */
function FieldRow({
  fieldKey,
  value,
  meta,
  error,
  notReady,
  onValue,
  onMeta,
}: {
  fieldKey: ProfileFieldKey;
  value: string;
  meta: FieldMeta;
  error?: string;
  notReady: boolean;
  onValue: (v: string) => void;
  onMeta: (m: FieldMeta) => void;
}) {
  const copy = PROFILE_FIELDS[fieldKey];
  const optional = isOptional(fieldKey);
  const unavailable = meta.isUnavailable === true;
  const dateId = React.useId();
  const bioId = React.useId();

  return (
    <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-card p-4">
      {copy.multiline ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={bioId}>{copy.label}</Label>
          <Textarea
            id={bioId}
            value={value}
            onChange={(e) => onValue(e.target.value)}
            disabled={unavailable}
            rows={3}
            placeholder={copy.placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${bioId}-error` : undefined}
          />
          {error ? (
            <p id={`${bioId}-error`} className={cn(bodySmall, "text-destructive")}>
              {error}
            </p>
          ) : null}
        </div>
      ) : (
        <FormField
          label={copy.label}
          placeholder={copy.placeholder}
          value={value}
          disabled={unavailable}
          error={error}
          onChange={(e) => onValue(e.target.value)}
        />
      )}

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <FormField
          type="date"
          label={PROFILE_EDITOR.lastChecked.label}
          hint={PROFILE_EDITOR.lastChecked.hint}
          value={meta.lastCheckedAt ?? ""}
          onChange={(e) => onMeta({ ...meta, lastCheckedAt: e.target.value || undefined })}
          containerClassName="min-w-[12rem]"
          id={dateId}
        />
        {optional ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <Switch
                checked={unavailable}
                onCheckedChange={(checked) => onMeta({ ...meta, isUnavailable: checked })}
                aria-label={`${PROFILE_EDITOR.markUnavailable.label} — ${copy.label}`}
                id={`${dateId}-unavailable`}
              />
              <Label htmlFor={`${dateId}-unavailable`}>{PROFILE_EDITOR.markUnavailable.label}</Label>
            </div>
            <p className={cn(bodySmall, "max-w-[22rem] text-muted-foreground")}>
              {PROFILE_EDITOR.markUnavailable.hint}
            </p>
          </div>
        ) : null}
      </div>

      {notReady ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{PROFILE_EDITOR.notReadyHint}</p>
      ) : null}
    </div>
  );
}

export function ProfileEditor({ record }: { record: PoliticianRecord }) {
  const seed = React.useMemo(() => draftFromRecord(record), [record]);
  const [pronoun, setPronoun] = React.useState<Pronoun>(seed.pronoun);
  const [values, setValues] = React.useState<Record<ProfileFieldKey, string>>({ ...seed.values });
  const [meta, setMeta] = React.useState<Partial<Record<ProfileFieldKey, FieldMeta>>>({ ...seed.meta });

  const [errors, setErrors] = React.useState<ProfileFieldErrors>({});
  const [saved, setSaved] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [conflict, setConflict] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const pronounId = React.useId();

  const order = profileFieldOrder(record.level);

  function currentInput(): ProfileDraftInput {
    return { pronoun, level: record.level, values, meta };
  }

  async function submit() {
    setPending(true);
    setErrors({});
    setFormError(null);
    setConflict(false);
    setSaved(false);
    try {
      // The version the screen read (record.version) is sent with the save; a stale version comes back as
      // version_conflict and nothing is overwritten (ADR-0067 / §8.4).
      const outcome = await saveProfileDraft(currentInput(), record.version);
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        return;
      }
      if (outcome.status === "version_conflict") {
        setConflict(true);
        return;
      }
      if (outcome.status === "error") {
        // A fixed §8.4 code → its plain-language sentence (ADR-0069); the browser never sees a raw code.
        setFormError(errorSentence(outcome.code));
        return;
      }
      setSaved(true);
    } catch {
      // Backstop: a thrown rejection from the (future) write path must surface, never hang the form.
      setFormError(PROFILE_EDITOR.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <section aria-labelledby="profile-editor-heading" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-3">
          <h3 id="profile-editor-heading" className={cn(titleMedium, "text-foreground")}>
            {PROFILE_EDITOR.heading}
          </h3>
          {isAiOrigin(record.origin) ? (
            <span className={cn(bodySmall, "rounded-full border border-border px-2 py-0.5 text-muted-foreground")}>
              {PROFILE_EDITOR.aiPopulatedBadge}
            </span>
          ) : null}
        </div>
        <p className="text-muted-foreground">{PROFILE_EDITOR.description}</p>
        {isAiOrigin(record.origin) ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{PROFILE_EDITOR.aiPopulatedNote}</p>
        ) : null}
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {conflict ? (
        <Alert variant="destructive">
          <AlertTitle>{PROFILE_EDITOR.versionConflict.heading}</AlertTitle>
          <AlertDescription>{PROFILE_EDITOR.versionConflict.body}</AlertDescription>
        </Alert>
      ) : null}

      {saved ? (
        <Alert>
          <AlertTitle>{PROFILE_EDITOR.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{PROFILE_EDITOR.pendingWritePath.body}</AlertDescription>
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
        {order.map((key) => (
          <FieldRow
            key={key}
            fieldKey={key}
            value={values[key]}
            meta={meta[key] ?? {}}
            error={errors[key] ? PROFILE_EDITOR.errorRequired : undefined}
            notReady={isOptional(key) && !isPublishReady(key, currentInput())}
            onValue={(v) => setValues((prev) => ({ ...prev, [key]: v }))}
            onMeta={(m) => setMeta((prev) => ({ ...prev, [key]: m }))}
          />
        ))}

        <div className="flex flex-col gap-1.5 rounded-[8px] border border-border bg-card p-4">
          <Label htmlFor={pronounId}>{PROFILE_EDITOR.pronoun.label}</Label>
          <Select value={pronoun} onValueChange={(v) => setPronoun(v as Pronoun)}>
            <SelectTrigger id={pronounId} className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PRONOUN_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className={cn(bodySmall, "text-muted-foreground")}>{PROFILE_EDITOR.pronoun.hint}</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? PROFILE_EDITOR.pending : PROFILE_EDITOR.save}
          </Button>
        </div>
      </form>
    </section>
  );
}
