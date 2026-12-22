"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useFieldArray, Controller, type Control, type FieldErrors } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useSnackbar } from "@/components/ui/snackbar";
import { cn } from "@/lib/utils";
import {
  LEVELS_OF_OPERATION,
  LEVEL_OF_OPERATION_LABEL,
  REGISTRATION_STATUSES,
  REGISTRATION_STATUS_LABEL,
  RESULTS_IMPORT_STATUSES,
  RESULTS_IMPORT_STATUS_LABEL,
  SOURCE_STATUSES,
  SOURCE_STATUS_LABEL,
} from "@/services/parties/adminPartyTypes";
import type { PartyFormValues } from "@/services/parties/partyFormSchema";
import { savePartyDraft } from "@/services/parties/savePartyDraft";
import { PARTY_FORM } from "./messages";

// The Add/Edit Party form (Epic 1.5, ADR-0038). React Hook Form owns the field state; validation is the
// shared `partyFormSchema` applied through `savePartyDraft` (one contract for the client and the future
// write path), whose per-field errors are mapped back onto the inputs. Fields are grouped into the eight
// sections of the 1.5 data model. Every optional value is an explicit null (empty inputs are coerced to
// null via setValueAs), never a blank; ideology/position is labelled "party self-described". The persistence
// seam is not wired yet, so the form says so (draft notice) rather than implying a database write.

interface PartyFormProps {
  mode: "create" | "update";
  slug?: string;
  initialValues: PartyFormValues;
  /** The party's display name, for the edit heading. */
  partyName?: string;
}

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

/** "" (or null) -> null, so an empty optional field is stored as the explicit missing state. */
const toNullable = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
/** Input string -> integer or null. */
const toNullableInt = (v: unknown) => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : null;
};
const splitList = (s: string): string[] => s.split(",").map((t) => t.trim()).filter(Boolean);

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 rounded-[var(--md-shape-field)] border border-border bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] text-foreground">
          {title}
        </h2>
        {description ? <p className={cn(bodySmall, "text-muted-foreground")}>{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Label + Select + inline error, with the a11y wiring FormField gives text inputs. */
function SelectField({
  label,
  value,
  onValueChange,
  options,
  error,
  id: idProp,
}: {
  label: string;
  value: string;
  onValueChange: (v: string) => void;
  options: readonly { value: string; label: string }[];
  error?: string;
  id?: string;
}) {
  const reactId = React.useId();
  const id = idProp ?? reactId;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger id={id} aria-invalid={error ? true : undefined} aria-describedby={errorId}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p id={errorId} className={cn(bodySmall, "text-destructive")}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

const REGISTRATION_OPTIONS = REGISTRATION_STATUSES.map((v) => ({ value: v, label: REGISTRATION_STATUS_LABEL[v] }));
const LEVEL_OPTIONS = LEVELS_OF_OPERATION.map((v) => ({ value: v, label: LEVEL_OF_OPERATION_LABEL[v] }));
const RESULTS_OPTIONS = RESULTS_IMPORT_STATUSES.map((v) => ({ value: v, label: RESULTS_IMPORT_STATUS_LABEL[v] }));
const SOURCE_OPTIONS = SOURCE_STATUSES.map((v) => ({ value: v, label: SOURCE_STATUS_LABEL[v] }));

export function PartyForm({ mode, slug, initialValues, partyName }: PartyFormProps) {
  const router = useRouter();
  const { show } = useSnackbar();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PartyFormValues>({ defaultValues: initialValues });

  const onSubmit = handleSubmit(async (values) => {
    const result = await savePartyDraft(values, { slug });
    if (result.ok) {
      const name = values.commonName || values.fullName;
      show({ message: mode === "create" ? PARTY_FORM.savedCreate(name) : PARTY_FORM.savedUpdate(name) });
      router.push("/parties");
      return;
    }
    for (const [key, message] of Object.entries(result.fieldErrors)) {
      setError(key as keyof PartyFormValues, { type: "server", message });
    }
    show({ message: result.formError ?? PARTY_FORM.formError, assertive: true });
  });

  const heading = mode === "create" ? PARTY_FORM.newTitle : PARTY_FORM.editTitle(partyName ?? "party");

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <nav aria-label="Breadcrumb" className={cn(bodySmall, "text-muted-foreground")}>
        <Link href="/parties" className="underline-offset-4 hover:underline">
          {PARTY_FORM.backToList}
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-[length:var(--md-headline-medium-size)] font-normal leading-[var(--md-headline-medium-line)] text-foreground">
          {heading}
        </h1>
        <p className={cn(bodySmall, "rounded-[var(--md-shape-field)] border border-border bg-muted/40 p-3 text-muted-foreground")}>
          {PARTY_FORM.draftNotice}
        </p>
      </header>

      {/* Identity */}
      <Section title={PARTY_FORM.sections.identity}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" error={errors.fullName?.message} {...register("fullName")} />
          <FormField label="Common name" error={errors.commonName?.message} {...register("commonName")} />
          <FormField label="Abbreviation" error={errors.abbreviation?.message} {...register("abbreviation")} />
          <FormField
            label="Ballot symbol"
            hint="Leave blank if none is published."
            error={errors.ballotSymbol?.message}
            {...register("ballotSymbol", { setValueAs: toNullable })}
          />
          <FormField
            label="Founding date"
            hint="As published (verbatim)."
            error={errors.foundingDate?.message}
            {...register("foundingDate", { setValueAs: toNullable })}
          />
          <FormField
            label="Logo URL"
            error={errors.logoUrl?.message}
            {...register("logoUrl", { setValueAs: toNullable })}
          />
        </div>
        <Controller
          name="alternativeNames"
          control={control}
          render={({ field }) => (
            <FormField
              label="Former / alternative names"
              hint="Comma-separated."
              value={field.value.join(", ")}
              onChange={(e) => field.onChange(splitList(e.target.value))}
              onBlur={field.onBlur}
              error={(errors.alternativeNames as { message?: string } | undefined)?.message}
            />
          )}
        />
      </Section>

      {/* Registration */}
      <Section title={PARTY_FORM.sections.registration}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            name="registrationStatus"
            control={control}
            render={({ field }) => (
              <SelectField
                label="Registration status"
                value={field.value}
                onValueChange={field.onChange}
                options={REGISTRATION_OPTIONS}
                error={errors.registrationStatus?.message}
              />
            )}
          />
          <Controller
            name="levelOfOperation"
            control={control}
            render={({ field }) => (
              <SelectField
                label="Level of operation"
                value={field.value}
                onValueChange={field.onChange}
                options={LEVEL_OPTIONS}
                error={errors.levelOfOperation?.message}
              />
            )}
          />
          <FormField
            label="Registration name"
            error={errors.registrationName?.message}
            {...register("registrationName", { setValueAs: toNullable })}
          />
          <FormField
            label="Registration number"
            hint="Leave blank if not published."
            error={errors.registrationNumber?.message}
            {...register("registrationNumber", { setValueAs: toNullable })}
          />
          <FormField
            label="Registered since"
            error={errors.registeredSince?.message}
            {...register("registeredSince", { setValueAs: toNullable })}
          />
          <FormField
            label="Current role"
            error={errors.currentRole?.message}
            {...register("currentRole", { setValueAs: toNullable })}
          />
        </div>
        <Controller
          name="statePresence"
          control={control}
          render={({ field }) => (
            <FormField
              label="State presence"
              hint="Comma-separated list of states."
              value={field.value.join(", ")}
              onChange={(e) => field.onChange(splitList(e.target.value))}
              onBlur={field.onBlur}
            />
          )}
        />
      </Section>

      {/* Ideology & platform */}
      <Section title={PARTY_FORM.sections.ideology} description={PARTY_FORM.selfDescribed}>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="statedPosition">Stated position</Label>
          <Textarea
            id="statedPosition"
            aria-invalid={errors.statedPosition ? true : undefined}
            {...register("statedPosition", { setValueAs: toNullable })}
          />
          {errors.statedPosition?.message ? (
            <p className={cn(bodySmall, "text-destructive")}>{errors.statedPosition.message}</p>
          ) : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            name="statedPriorities"
            control={control}
            render={({ field }) => (
              <FormField
                label="Stated priorities"
                hint="Comma-separated."
                value={field.value.join(", ")}
                onChange={(e) => field.onChange(splitList(e.target.value))}
                onBlur={field.onBlur}
              />
            )}
          />
          <Controller
            name="issues"
            control={control}
            render={({ field }) => (
              <FormField
                label="Key issues"
                hint="Comma-separated."
                value={field.value.join(", ")}
                onChange={(e) => field.onChange(splitList(e.target.value))}
                onBlur={field.onBlur}
              />
            )}
          />
        </div>
      </Section>

      {/* Leadership */}
      <Section title={PARTY_FORM.sections.leadership}>
        <OfficersEditor control={control} register={register} errors={errors} />
      </Section>

      {/* Structure */}
      <Section title={PARTY_FORM.sections.structure}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="State chapters"
            hint='e.g. "36 + FCT".'
            error={errors.stateChapterCount?.message}
            {...register("stateChapterCount", { setValueAs: toNullable })}
          />
          <FormField
            label="LGA / ward chapters"
            error={errors.lgaWardChapters?.message}
            {...register("lgaWardChapters", { setValueAs: toNullable })}
          />
          <FormField
            label="Membership figures"
            hint='Leave blank for "Not publicly documented".'
            error={errors.membershipFigures?.message}
            {...register("membershipFigures", { setValueAs: toNullable })}
          />
        </div>
      </Section>

      {/* Electoral record */}
      <Section title={PARTY_FORM.sections.electoral}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Federal seats"
            type="number"
            inputMode="numeric"
            error={errors.federalSeats?.message}
            {...register("federalSeats", { setValueAs: toNullableInt })}
          />
          <FormField
            label="State governors"
            type="number"
            inputMode="numeric"
            hint='Leave blank for "Awaiting import".'
            error={errors.stateGovernors?.message}
            {...register("stateGovernors", { setValueAs: toNullableInt })}
          />
          <Controller
            name="resultsImportStatus"
            control={control}
            render={({ field }) => (
              <SelectField
                label="Results import status"
                value={field.value}
                onValueChange={field.onChange}
                options={RESULTS_OPTIONS}
                error={errors.resultsImportStatus?.message}
              />
            )}
          />
        </div>
      </Section>

      {/* Sources */}
      <Section
        title={PARTY_FORM.sections.sources}
        description="Every claim-bearing fact should reference a source."
      >
        <SourcesEditor control={control} register={register} errors={errors} />
      </Section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting
            ? PARTY_FORM.save.pending
            : mode === "create"
              ? PARTY_FORM.save.create
              : PARTY_FORM.save.update}
        </Button>
        <Button asChild variant="outline">
          <Link href="/parties">{PARTY_FORM.cancel}</Link>
        </Button>
      </div>
    </form>
  );
}

/* ─────────────────────────── Repeatable editors (minimal this round) ─────────────────────────── */

type Register = ReturnType<typeof useForm<PartyFormValues>>["register"];

function newOfficer() {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `off-${Date.now()}`,
    role: "",
    name: null,
    assumedDate: null,
    termEnd: null,
    sourceId: null,
  };
}

function OfficersEditor({
  control,
  register,
  errors,
}: {
  control: Control<PartyFormValues>;
  register: Register;
  errors: FieldErrors<PartyFormValues>;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "officers" });
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-[length:var(--md-label-large-size)] font-medium text-foreground">
        {PARTY_FORM.officers.heading}
      </h3>
      {fields.length === 0 ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{PARTY_FORM.officers.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {fields.map((f, i) => (
            <li key={f.id} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <FormField
                label={PARTY_FORM.officers.roleLabel}
                error={errors.officers?.[i]?.role?.message}
                {...register(`officers.${i}.role` as const)}
              />
              <FormField
                label={PARTY_FORM.officers.nameLabel}
                hint={PARTY_FORM.officers.nameHint}
                error={errors.officers?.[i]?.name?.message}
                {...register(`officers.${i}.name` as const, { setValueAs: toNullable })}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={PARTY_FORM.officers.remove(f.role)}
                onClick={() => remove(i)}
              >
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button type="button" variant="outline" size="sm" onClick={() => append(newOfficer())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {PARTY_FORM.officers.add}
        </Button>
      </div>
    </div>
  );
}

function newSource() {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `src-${Date.now()}`,
    title: "",
    url: null,
    status: "needs-review" as const,
    publicationDate: null,
    lastVerifiedDate: null,
    addedDate: new Date().toISOString(),
    correctionHistory: [],
  };
}

function SourcesEditor({
  control,
  register,
  errors,
}: {
  control: Control<PartyFormValues>;
  register: Register;
  errors: FieldErrors<PartyFormValues>;
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "sources" });
  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{PARTY_FORM.sourcesEditor.empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {fields.map((f, i) => (
            <li key={f.id} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <FormField
                label={PARTY_FORM.sourcesEditor.titleLabel}
                error={errors.sources?.[i]?.title?.message}
                {...register(`sources.${i}.title` as const)}
              />
              <FormField
                label={PARTY_FORM.sourcesEditor.urlLabel}
                error={errors.sources?.[i]?.url?.message}
                {...register(`sources.${i}.url` as const, { setValueAs: toNullable })}
              />
              <Controller
                name={`sources.${i}.status` as const}
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={PARTY_FORM.sourcesEditor.statusLabel}
                    value={field.value}
                    onValueChange={field.onChange}
                    options={SOURCE_OPTIONS}
                    error={errors.sources?.[i]?.status?.message}
                  />
                )}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="sm:col-start-3"
                aria-label={PARTY_FORM.sourcesEditor.remove(f.title)}
                onClick={() => remove(i)}
              >
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button type="button" variant="outline" size="sm" onClick={() => append(newSource())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {PARTY_FORM.sourcesEditor.add}
        </Button>
      </div>
    </div>
  );
}
