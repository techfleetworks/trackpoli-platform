"use client";

import * as React from "react";
import { CircleCheck, AlertTriangle, Circle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RecordStatusTag } from "@/components/ui/status-tag";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import {
  EMPTY_CHECKLIST,
  REVIEW_CHECKLIST,
  canVerify,
  deriveChecklistSignals,
  submitReview,
  type ChecklistState,
  type ReviewChecklistKey,
  type ReviewDecision,
  type Reviewer,
  type SubmitReviewResult,
} from "@/services/politicians/reviewWorkspace";
import { errorSentence } from "./recordErrorMessages";
import { REVIEW_WORKSPACE, REVIEW_CHECKLIST_COPY } from "./reviewWorkspaceMessages";

// The reviewer workspace (§4.12, 6.6). A queue of records awaiting review on the left; the selected record's
// verification checklist + the three decisions on the right. The UI owns selection + local checklist/note state
// + the submit call; every RULE (the verify gate, the decision→status map, the awaiting-review guard, reviewer
// identity) lives in the reviewWorkspace service it depends down onto. The result is HONEST: persistence is
// Phase 2 (ADR-0063), so the panel says the decision was recorded but nothing is saved yet — it never claims a
// record was verified or published. Verify is a distinct action from publish: this workspace never publishes.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";
const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";

function SignalIcon({ signal }: { signal: "ok" | "warn" | "manual" }) {
  if (signal === "ok") return <CircleCheck size={16} aria-hidden="true" className="text-foreground" />;
  if (signal === "warn") return <AlertTriangle size={16} aria-hidden="true" className="text-destructive" />;
  return <Circle size={16} aria-hidden="true" className="text-muted-foreground" />;
}

function ReviewPanel({
  record,
  reviewer,
}: {
  record: PoliticianRecord;
  reviewer: Reviewer;
}) {
  const [checklist, setChecklist] = React.useState<ChecklistState>(EMPTY_CHECKLIST);
  const [note, setNote] = React.useState("");
  const [result, setResult] = React.useState<SubmitReviewResult | null>(null);
  // An unexpected thrown failure is tracked separately from the typed SubmitReviewResult: an exception is not a
  // known §8.4 outcome, so it is shown as a neutral sentence rather than coerced into a specific (wrong) code.
  const [threw, setThrew] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const noteId = React.useId();
  // Local state (checklist/note/result) is reset when the selected record changes by remounting this panel
  // with key={record.slug} at the call site — cleaner than resetting state in an effect.

  const signals = React.useMemo(() => deriveChecklistSignals(record), [record]);
  const signalFor = (key: ReviewChecklistKey) => signals.find((s) => s.key === key)!;
  const verifyReady = canVerify(record, checklist);

  function toggle(key: ReviewChecklistKey, checked: boolean) {
    setResult(null);
    setThrew(false);
    setChecklist((prev) => ({ ...prev, [key]: checked }));
  }

  async function decide(decision: ReviewDecision) {
    setPending(true);
    setResult(null);
    setThrew(false);
    try {
      const outcome = await submitReview(record, {
        slug: record.slug,
        reviewerId: reviewer.id,
        reviewerName: reviewer.name,
        decision,
        checklist,
        note,
      });
      setResult(outcome);
    } catch {
      // An unexpected throw is not a known §8.4 outcome — show a neutral sentence, never a specific code.
      setThrew(true);
    } finally {
      setPending(false);
    }
  }

  const resultText = threw
    ? REVIEW_WORKSPACE.result.unexpected
    : result === null
      ? null
      : result.status === "write-path-pending"
        ? REVIEW_WORKSPACE.result.pending(result.review.resultingStatus)
        : result.status === "error"
          ? errorSentence(result.code)
          : (result.errors.checklist
              ? REVIEW_WORKSPACE.result.invalidChecklist
              : result.errors.note
                ? REVIEW_WORKSPACE.result.invalidNote
                : result.errors.status
                  ? REVIEW_WORKSPACE.result.invalidStatus
                  : REVIEW_WORKSPACE.result.invalidReviewer);
  const resultIsError = threw || (result !== null && result.status !== "write-path-pending");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={cn(titleMedium, "text-foreground")}>{record.fullName}</h3>
          <RecordStatusTag status={record.status} />
        </div>
        <p className={cn(bodySmall, "text-muted-foreground")}>
          {record.office} · {record.partyAbbreviation} · {record.lga ? `${record.lga}, ${record.state}` : record.state}
        </p>
        <p className={cn(bodySmall, "text-muted-foreground")}>{REVIEW_WORKSPACE.reviewingAs(reviewer.name)}</p>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className={cn(bodySmall, "font-medium text-foreground")}>{REVIEW_WORKSPACE.checklistHeading}</legend>
        <p className={cn(bodySmall, "text-muted-foreground")}>{REVIEW_WORKSPACE.checklistNote}</p>
        {REVIEW_CHECKLIST.map((key) => {
          const copy = REVIEW_CHECKLIST_COPY[key];
          const sig = signalFor(key);
          const id = `review-${key}`;
          return (
            <div key={key} className="flex items-start gap-3 rounded-[8px] border border-border p-3">
              <Checkbox
                id={id}
                checked={checklist[key]}
                disabled={sig.blocked}
                onCheckedChange={(c) => toggle(key, c === true)}
                className="mt-0.5"
              />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SignalIcon signal={sig.signal} />
                  <Label htmlFor={id} className={cn(sig.blocked && "text-muted-foreground")}>
                    {copy.label}
                  </Label>
                </div>
                <p className={cn(bodySmall, "text-muted-foreground")}>{copy.description}</p>
                {sig.signal !== "manual" ? (
                  <p className={cn(bodySmall, sig.blocked ? "text-destructive" : "text-muted-foreground")}>{sig.hint}</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={noteId}>{REVIEW_WORKSPACE.noteLabel}</Label>
        <Textarea
          id={noteId}
          value={note}
          onChange={(e) => {
            setResult(null);
            setThrew(false);
            setNote(e.target.value);
          }}
          rows={3}
        />
        <p className={cn(bodySmall, "text-muted-foreground")}>{REVIEW_WORKSPACE.noteHintReturn}</p>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => decide("approved")} disabled={pending || !verifyReady}>
            {REVIEW_WORKSPACE.decisions.verify}
          </Button>
          <Button variant="outline" onClick={() => decide("needs_correction")} disabled={pending}>
            {REVIEW_WORKSPACE.decisions.needsCorrection}
          </Button>
          <Button variant="outline" onClick={() => decide("rejected")} disabled={pending}>
            {REVIEW_WORKSPACE.decisions.reject}
          </Button>
        </div>
        {!verifyReady ? (
          <p className={cn(bodySmall, "text-muted-foreground")}>{REVIEW_WORKSPACE.decisions.verifyDisabledHint}</p>
        ) : null}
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
    </div>
  );
}

export function ReviewWorkspace({
  records,
  reviewer,
}: {
  records: readonly PoliticianRecord[];
  reviewer: Reviewer;
}) {
  const [selectedSlug, setSelectedSlug] = React.useState<string | null>(records[0]?.slug ?? null);
  const selected = records.find((r) => r.slug === selectedSlug) ?? null;

  return (
    <section aria-label={REVIEW_WORKSPACE.title} className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className={cn(titleMedium, "text-2xl text-foreground")}>{REVIEW_WORKSPACE.title}</h1>
        <p className="text-muted-foreground">{REVIEW_WORKSPACE.intro}</p>
      </div>

      {records.length === 0 ? (
        <p className={cn(bodySmall, "rounded-[8px] border border-border bg-card p-6 text-muted-foreground")}>
          {REVIEW_WORKSPACE.empty}
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <nav aria-label={REVIEW_WORKSPACE.queueHeading} className="flex flex-col gap-2">
            <h2 className={cn(bodySmall, "font-medium text-foreground")}>
              {REVIEW_WORKSPACE.queueHeading} ({records.length})
            </h2>
            <ul className="flex flex-col gap-1">
              {records.map((r) => (
                <li key={r.slug}>
                  <Button
                    type="button"
                    variant="ghost"
                    size="inline"
                    onClick={() => setSelectedSlug(r.slug)}
                    aria-current={r.slug === selectedSlug ? "true" : undefined}
                    className={cn(
                      "block w-full whitespace-normal rounded-[8px] border border-border p-3 text-left",
                      r.slug === selectedSlug ? "bg-secondary text-secondary-foreground" : "bg-card hover:bg-muted",
                    )}
                  >
                    <span className="block font-medium text-foreground">{r.fullName}</span>
                    <span className={cn(bodySmall, "block text-muted-foreground")}>{r.office}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="rounded-[8px] border border-border bg-card p-4">
            {selected ? (
              <ReviewPanel key={selected.slug} record={selected} reviewer={reviewer} />
            ) : (
              <p className={cn(bodySmall, "text-muted-foreground")}>{REVIEW_WORKSPACE.pickPrompt}</p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
