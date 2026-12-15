"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import {
  AI_POPULATABLE_FIELDS,
  AI_EXCLUDED_FIELDS,
  requestAiPopulation,
  isAiPopulated,
  type AiPopulatableField,
  type AiPopulatedMap,
  type AiPopulateResult,
} from "@/services/politicians/aiPopulate";
import { AI_POPULATE, AI_FIELD_LABELS } from "./aiPopulateMessages";
import { AiPopulatedBadge } from "./AiPopulatedBadge";

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

// The AI-populate dialog (§4.11, Figma P24/PD16). It lets an admin pick which descriptive fields to have AI
// fill, states the governance plainly (draft only, each value sourced, never published, identity/pronoun
// excluded), and on submit calls the service seam. The service calls no model and saves nothing today
// (Phase 2), so the result is HONEST: "nothing was generated or saved." The UI owns only selection + the file
// read of the result; every rule lives in the service it depends down onto (services AGENTS.md). The field
// checklist shows each field's current value and the ✦ badge + source where a field is already AI-populated,
// so provenance is visible here (acceptance 6.4) even before the Phase 2 write path.

/** Which record field backs each AI-populatable key, so the checklist can show the current value. `shortBio`
 *  is not on the list projection, so it reads as empty until the full record is wired (Phase 2). */
function currentValueFor(record: PoliticianRecord, field: AiPopulatableField): string {
  switch (field) {
    case "office":
      return record.office;
    case "constituency":
      return record.constituency;
    case "state":
      return record.state;
    case "lga":
      return record.lga ?? "";
    case "shortBio":
      return "";
  }
}

export function AiPopulateDialog({
  record,
  aiPopulated = {},
}: {
  record: PoliticianRecord;
  /** The record's current field→source provenance (the `ai_populated` map). Defaults empty until Phase 2. */
  aiPopulated?: AiPopulatedMap;
}) {
  const [open, setOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<ReadonlySet<AiPopulatableField>>(new Set());
  const [result, setResult] = React.useState<AiPopulateResult | null>(null);
  const [pending, setPending] = React.useState(false);
  const headingId = React.useId();

  // LGA only applies to an LGA-level office; do not offer to populate a field the record cannot have.
  const fields = AI_POPULATABLE_FIELDS.filter((f) => f !== "lga" || record.level === "lga");

  function toggle(field: AiPopulatableField, checked: boolean) {
    setResult(null);
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(field);
      else next.delete(field);
      return next;
    });
  }

  async function onPopulate() {
    setPending(true);
    setResult(null);
    try {
      const outcome = await requestAiPopulation(record, [...selected]);
      setResult(outcome);
    } catch {
      setResult({ status: "error", message: "The request could not be completed. Please try again." });
    } finally {
      setPending(false);
    }
  }

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setSelected(new Set());
      setResult(null);
    }
  }

  const resultText =
    result === null
      ? null
      : result.status === "write-path-pending"
        ? AI_POPULATE.result.pending
        : result.status === "none-selected"
          ? AI_POPULATE.result.noneSelected
          : AI_POPULATE.result.errorPrefix + result.message;
  const resultIsError = result?.status === "none-selected" || result?.status === "error";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Sparkles size={16} aria-hidden="true" />
          {AI_POPULATE.trigger}
        </Button>
      </DialogTrigger>
      <DialogContent aria-labelledby={headingId} className="max-w-xl">
        <DialogHeader>
          <DialogTitle id={headingId}>{AI_POPULATE.title}</DialogTitle>
          <DialogDescription>{AI_POPULATE.description}</DialogDescription>
        </DialogHeader>

        <fieldset className="flex flex-col gap-3">
          <legend className={cn(bodySmall, "mb-2 font-medium text-foreground")}>
            {AI_POPULATE.fieldsHeading}
          </legend>
          {fields.map((field) => {
            const id = `ai-populate-${field}`;
            const already = isAiPopulated(aiPopulated, field);
            return (
              <div key={field} className="flex items-start gap-3 rounded-[8px] border border-border p-3">
                <Checkbox
                  id={id}
                  checked={selected.has(field)}
                  onCheckedChange={(checked) => toggle(field, checked === true)}
                  className="mt-0.5"
                />
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={id}>{AI_FIELD_LABELS[field]}</Label>
                    {already ? <AiPopulatedBadge source={aiPopulated[field]?.sourceLabel} /> : null}
                  </div>
                  <p className={cn(bodySmall, "text-muted-foreground")}>
                    {AI_POPULATE.currentValue(currentValueFor(record, field))}
                  </p>
                </div>
              </div>
            );
          })}
        </fieldset>

        <div className="flex flex-col gap-2">
          <p className={cn(bodySmall, "font-medium text-foreground")}>{AI_POPULATE.excludedHeading}</p>
          <ul className={cn(bodySmall, "flex flex-col gap-1 text-muted-foreground")}>
            {(Object.keys(AI_EXCLUDED_FIELDS) as (keyof typeof AI_EXCLUDED_FIELDS)[]).map((k) => (
              <li key={k}>{AI_EXCLUDED_FIELDS[k]}</li>
            ))}
          </ul>
        </div>

        {resultText ? (
          <p
            role={resultIsError ? "alert" : "status"}
            aria-live="polite"
            className={cn(
              bodySmall,
              "rounded-[8px] border p-3",
              resultIsError
                ? "border-destructive text-destructive"
                : "border-border bg-secondary text-secondary-foreground",
            )}
          >
            {resultText}
          </p>
        ) : null}

        <DialogFooter>
          <DialogClose asChild>
            <Button variant="ghost">{AI_POPULATE.cancel}</Button>
          </DialogClose>
          <Button onClick={onPopulate} disabled={pending || selected.size === 0}>
            <Sparkles size={16} aria-hidden="true" />
            {AI_POPULATE.populate}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
