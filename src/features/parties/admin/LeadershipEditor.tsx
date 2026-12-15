"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm, useFieldArray, Controller, type Control, type FieldErrors } from "react-hook-form";
import { Plus, Trash2, ArrowUp, ArrowDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useSnackbar } from "@/components/ui/snackbar";
import { cn } from "@/lib/utils";
import type { LeadershipFormValues } from "@/services/parties/leadershipFormSchema";
import { saveLeadership } from "@/services/parties/saveLeadership";
import { LEADERSHIP } from "./messages";

// Leadership editor (Epic 1.5, ADR-0052): the full editor for a party's officers and governing organs,
// the deep-edit counterpart to the minimal inline rows on the Add/Edit form. React Hook Form owns the field
// state; validation is the shared `leadershipFormSchema` applied through `saveLeadership` (one contract with
// the future write path). An officer's name is an explicit nullable (blank -> null, a vacant/undocumented
// seat), and each officer may link to one of the party's sources. Organ order is editable (move up/down);
// the seam normalises it to a dense 0-based order on save.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const NO_SOURCE = "__none__";
const toNullable = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

type Register = ReturnType<typeof useForm<LeadershipFormValues>>["register"];

/** One of the party's sources, for the officer source-link select. */
export interface SourceOption {
  readonly id: string;
  readonly title: string;
}

interface LeadershipEditorProps {
  slug: string;
  partyName: string;
  initialValues: LeadershipFormValues;
  /** The party's sources, so an officer fact can be linked to the source it comes from. */
  sourceOptions: readonly SourceOption[];
}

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

export function LeadershipEditor({ slug, partyName, initialValues, sourceOptions }: LeadershipEditorProps) {
  const router = useRouter();
  const { show } = useSnackbar();
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LeadershipFormValues>({ defaultValues: initialValues });

  const onSubmit = handleSubmit(async (values) => {
    const result = await saveLeadership(values, { slug });
    if (result.ok) {
      show({ message: LEADERSHIP.saved(partyName) });
      router.push(`/parties/${slug}/edit`);
      return;
    }
    for (const [key, message] of Object.entries(result.fieldErrors)) {
      setError(key as never, { type: "server", message });
    }
    show({ message: result.formError ?? LEADERSHIP.formError, assertive: true });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <nav aria-label="Breadcrumb" className={cn(bodySmall, "text-muted-foreground")}>
        <Link href={`/parties/${slug}/edit`} className="underline-offset-4 hover:underline">
          {LEADERSHIP.backToParty}
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-[length:var(--md-headline-medium-size)] font-normal leading-[var(--md-headline-medium-line)] text-foreground">
          {LEADERSHIP.title(partyName)}
        </h1>
        <p className={cn(bodySmall, "text-muted-foreground")}>{LEADERSHIP.intro}</p>
        <p className={cn(bodySmall, "rounded-[var(--md-shape-field)] border border-border bg-muted/40 p-3 text-muted-foreground")}>
          {LEADERSHIP.draftNotice}
        </p>
      </header>

      <Section title={LEADERSHIP.officers.heading}>
        <OfficersEditor control={control} register={register} errors={errors} sourceOptions={sourceOptions} />
      </Section>

      <Section title={LEADERSHIP.organs.heading} description={LEADERSHIP.organs.description}>
        <OrgansEditor control={control} register={register} errors={errors} />
      </Section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? LEADERSHIP.save.pending : LEADERSHIP.save.label}
        </Button>
        <Button asChild variant="outline">
          <Link href={`/parties/${slug}/edit`}>{LEADERSHIP.cancel}</Link>
        </Button>
      </div>
    </form>
  );
}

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
  sourceOptions,
}: {
  control: Control<LeadershipFormValues>;
  register: Register;
  errors: FieldErrors<LeadershipFormValues>;
  sourceOptions: readonly SourceOption[];
}) {
  const { fields, append, remove } = useFieldArray({ control, name: "officers" });
  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{LEADERSHIP.officers.empty}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {fields.map((f, i) => (
            <li key={f.id} className="rounded-[var(--md-shape-field)] border border-border p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  label={LEADERSHIP.officers.roleLabel}
                  error={errors.officers?.[i]?.role?.message}
                  {...register(`officers.${i}.role` as const)}
                />
                <FormField
                  label={LEADERSHIP.officers.nameLabel}
                  hint={LEADERSHIP.officers.nameHint}
                  error={errors.officers?.[i]?.name?.message}
                  {...register(`officers.${i}.name` as const, { setValueAs: toNullable })}
                />
                <FormField
                  label={LEADERSHIP.officers.assumedLabel}
                  error={errors.officers?.[i]?.assumedDate?.message}
                  {...register(`officers.${i}.assumedDate` as const, { setValueAs: toNullable })}
                />
                <FormField
                  label={LEADERSHIP.officers.termEndLabel}
                  error={errors.officers?.[i]?.termEnd?.message}
                  {...register(`officers.${i}.termEnd` as const, { setValueAs: toNullable })}
                />
                <Controller
                  name={`officers.${i}.sourceId` as const}
                  control={control}
                  render={({ field }) => (
                    <SourceSelect
                      value={field.value}
                      onValueChange={field.onChange}
                      sourceOptions={sourceOptions}
                    />
                  )}
                />
              </div>
              <div className="mt-3 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={LEADERSHIP.officers.remove(f.role)}
                  onClick={() => remove(i)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {LEADERSHIP.officers.remove(f.role)}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div>
        <Button type="button" variant="outline" size="sm" onClick={() => append(newOfficer())}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {LEADERSHIP.officers.add}
        </Button>
      </div>
    </div>
  );
}

function SourceSelect({
  value,
  onValueChange,
  sourceOptions,
}: {
  value: string | null;
  onValueChange: (v: string | null) => void;
  sourceOptions: readonly SourceOption[];
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{LEADERSHIP.officers.sourceLabel}</Label>
      <Select
        value={value ?? NO_SOURCE}
        onValueChange={(v) => onValueChange(v === NO_SOURCE ? null : v)}
      >
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_SOURCE}>{LEADERSHIP.officers.sourceNone}</SelectItem>
          {sourceOptions.map((s) => (
            <SelectItem key={s.id} value={s.id}>
              {s.title}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function newOrgan(order: number) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `org-${Date.now()}`,
    name: "",
    order,
  };
}

function OrgansEditor({
  control,
  register,
  errors,
}: {
  control: Control<LeadershipFormValues>;
  register: Register;
  errors: FieldErrors<LeadershipFormValues>;
}) {
  const { fields, append, remove, move } = useFieldArray({ control, name: "organs" });
  return (
    <div className="flex flex-col gap-3">
      {fields.length === 0 ? (
        <p className={cn(bodySmall, "text-muted-foreground")}>{LEADERSHIP.organs.empty}</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {fields.map((f, i) => (
            <li key={f.id} className="grid items-end gap-3 sm:grid-cols-[1fr_auto]">
              <FormField
                label={LEADERSHIP.organs.nameLabel}
                error={errors.organs?.[i]?.name?.message}
                {...register(`organs.${i}.name` as const)}
              />
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={LEADERSHIP.organs.moveUp(f.name)}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowUp className="h-5 w-5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={LEADERSHIP.organs.moveDown(f.name)}
                  disabled={i === fields.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowDown className="h-5 w-5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={LEADERSHIP.organs.remove(f.name)}
                  onClick={() => remove(i)}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append(newOrgan(fields.length))}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {LEADERSHIP.organs.add}
        </Button>
      </div>
    </div>
  );
}
