"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { RecordStatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/utils";
import {
  createPoliticianDraft,
  type CreateFieldErrors,
  type CreatePoliticianInput,
} from "@/services/politicians/createPolitician";
import type { DuplicateMatch } from "@/services/politicians/duplicateDetection";
import type { PoliticianLevel, Pronoun } from "@/services/politicians/politicianTypes";
import { errorSentence } from "./recordErrorMessages";
import { CREATE_POLITICIAN, LEVEL_OPTIONS, PRONOUN_OPTIONS } from "./createPoliticianMessages";

// The Create politician screen (§4.2). A controlled form (the repo's form pattern: useState per field +
// FormField + a plain validate-on-submit, matching InviteAdminDialog) that collects the required set and calls
// the createPoliticianDraft write seam. All of validation and the authoritative duplicate guard live in the
// service (src/services/politicians/createPolitician.ts); this component is presentation + local form state. On
// a strong/exact duplicate it shows the compare panel (Open existing / Create anyway); on a clean pass it shows
// the honest "validated but not yet persisted" notice (persistence is the Phase 2 write path, ADR-0054). Colour
// via semantic tokens only; every field has a visible, associated label (universal-accessibility-wcag).

const titleLarge =
  "text-[length:var(--md-title-large-size)] font-medium leading-[var(--md-title-large-line)] tracking-[var(--md-title-large-tracking)]";

type Result =
  | { status: "duplicate"; matches: readonly DuplicateMatch[] }
  | { status: "write-path-pending" }
  | null;

export function CreatePolitician() {
  const [fullName, setFullName] = React.useState("");
  const [office, setOffice] = React.useState("");
  const [level, setLevel] = React.useState<PoliticianLevel>("federal");
  const [constituency, setConstituency] = React.useState("");
  const [stateName, setStateName] = React.useState("");
  const [lga, setLga] = React.useState("");
  const [pronoun, setPronoun] = React.useState<Pronoun>("they_them");
  const [primarySourceUrl, setPrimarySourceUrl] = React.useState("");

  const [errors, setErrors] = React.useState<CreateFieldErrors>({});
  const [result, setResult] = React.useState<Result>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  const levelId = React.useId();
  const pronounId = React.useId();

  function currentInput(): CreatePoliticianInput {
    return {
      fullName,
      office,
      level,
      constituency,
      state: stateName,
      lga: level === "lga" ? lga : undefined,
      pronoun,
      primarySourceUrl,
    };
  }

  async function submit(force: boolean) {
    setPending(true);
    setErrors({});
    setFormError(null);
    try {
      const outcome = await createPoliticianDraft(currentInput(), { force });
      if (outcome.status === "invalid") {
        setErrors(outcome.errors);
        setResult(null);
        return;
      }
      if (outcome.status === "duplicate") {
        setResult({ status: "duplicate", matches: outcome.matches });
        return;
      }
      if (outcome.status === "error") {
        // A §8.4 code mapped to the shared sentence (ADR-0069) — never a raw code or backend string.
        setFormError(errorSentence(outcome.code));
        return;
      }
      setResult({ status: "write-path-pending" });
    } catch {
      // Backstop: a thrown rejection from the (future) write path must still surface, never hang the form.
      setFormError(CREATE_POLITICIAN.error);
    } finally {
      setPending(false);
    }
  }

  if (result?.status === "write-path-pending") {
    return (
      <section aria-label={CREATE_POLITICIAN.title} className="flex max-w-xl flex-col gap-6">
        <Alert>
          <AlertTitle>{CREATE_POLITICIAN.pendingWritePath.heading}</AlertTitle>
          <AlertDescription>{CREATE_POLITICIAN.pendingWritePath.body}</AlertDescription>
        </Alert>
        <Button asChild variant="outline" className="w-fit">
          <Link href="/politicians">{CREATE_POLITICIAN.backToList}</Link>
        </Button>
      </section>
    );
  }

  return (
    <section aria-label={CREATE_POLITICIAN.title} className="flex max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Button asChild variant="ghost" size="sm" className="w-fit -ml-2 text-muted-foreground">
          <Link href="/politicians">
            <ArrowLeft size={18} aria-hidden="true" />
            {CREATE_POLITICIAN.backToList}
          </Link>
        </Button>
        <h1 className={cn(titleLarge, "text-foreground")}>{CREATE_POLITICIAN.title}</h1>
        <p className="text-muted-foreground">{CREATE_POLITICIAN.subtitle}</p>
      </div>

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      {result?.status === "duplicate" ? (
        <Card role="alert" aria-labelledby="dup-heading">
          <CardHeader>
            <CardTitle id="dup-heading">{CREATE_POLITICIAN.duplicate.heading}</CardTitle>
            <CardDescription>{CREATE_POLITICIAN.duplicate.body}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ul className="flex flex-col gap-2">
              {result.matches.map((m) => (
                <li
                  key={m.record.slug}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-border px-3 py-2"
                >
                  <span className="flex flex-col">
                    <span className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{m.record.fullName}</span>
                      <RecordStatusTag status={m.record.status} />
                      <span className="text-muted-foreground">
                        {CREATE_POLITICIAN.duplicate.confidence[m.confidence]}
                      </span>
                    </span>
                    <span className="text-muted-foreground">{m.record.office}</span>
                    <span className="text-muted-foreground">{m.reasons.join(" ")}</span>
                  </span>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/politicians/${m.record.slug}`}>
                      {CREATE_POLITICIAN.duplicate.openExisting}
                    </Link>
                  </Button>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setResult(null)}>
                {CREATE_POLITICIAN.cancel}
              </Button>
              <Button type="button" onClick={() => submit(true)} disabled={pending}>
                {CREATE_POLITICIAN.duplicate.createAnyway}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <form
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
      >
        <FormField
          label={CREATE_POLITICIAN.fields.fullName.label}
          placeholder={CREATE_POLITICIAN.fields.fullName.placeholder}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          error={errors.fullName}
          autoComplete="off"
        />
        <FormField
          label={CREATE_POLITICIAN.fields.office.label}
          placeholder={CREATE_POLITICIAN.fields.office.placeholder}
          value={office}
          onChange={(e) => setOffice(e.target.value)}
          error={errors.office}
          autoComplete="off"
        />

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={levelId}>{CREATE_POLITICIAN.fields.level.label}</Label>
          <Select value={level} onValueChange={(v) => setLevel(v as PoliticianLevel)}>
            <SelectTrigger id={levelId}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEVEL_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <FormField
          label={CREATE_POLITICIAN.fields.constituency.label}
          placeholder={CREATE_POLITICIAN.fields.constituency.placeholder}
          value={constituency}
          onChange={(e) => setConstituency(e.target.value)}
          error={errors.constituency}
          autoComplete="off"
        />
        <FormField
          label={CREATE_POLITICIAN.fields.state.label}
          placeholder={CREATE_POLITICIAN.fields.state.placeholder}
          value={stateName}
          onChange={(e) => setStateName(e.target.value)}
          error={errors.state}
          autoComplete="off"
        />
        {level === "lga" ? (
          <FormField
            label={CREATE_POLITICIAN.fields.lga.label}
            placeholder={CREATE_POLITICIAN.fields.lga.placeholder}
            value={lga}
            onChange={(e) => setLga(e.target.value)}
            error={errors.lga}
            autoComplete="off"
          />
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor={pronounId}>{CREATE_POLITICIAN.fields.pronoun.label}</Label>
          <Select value={pronoun} onValueChange={(v) => setPronoun(v as Pronoun)}>
            <SelectTrigger id={pronounId}>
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
          <p className="text-[length:var(--md-body-small-size)] text-muted-foreground">
            {CREATE_POLITICIAN.fields.pronoun.hint}
          </p>
        </div>

        <FormField
          label={CREATE_POLITICIAN.fields.primarySource.label}
          type="url"
          inputMode="url"
          placeholder={CREATE_POLITICIAN.fields.primarySource.placeholder}
          hint={CREATE_POLITICIAN.fields.primarySource.hint}
          value={primarySourceUrl}
          onChange={(e) => setPrimarySourceUrl(e.target.value)}
          error={errors.primarySourceUrl}
          autoComplete="off"
        />

        <div className="flex gap-2">
          <Button asChild variant="outline" type="button">
            <Link href="/politicians">{CREATE_POLITICIAN.cancel}</Link>
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? CREATE_POLITICIAN.pending : CREATE_POLITICIAN.submit}
          </Button>
        </div>
      </form>
    </section>
  );
}
