"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import { listParties } from "@/services/parties/listParties";
import {
  commitBulkOperation,
  planBulkOperation,
  type BulkAction,
  type BulkCommitResult,
  type BulkPlan,
  type ChangePartyParams,
} from "@/services/politicians/bulkOperations";
import { BULK_ACTIONS } from "./bulkActionsMessages";

// The bulk actions bar (§4.13, 6.5). Appears when records are selected in the list. It owns the pick-action →
// confirm → result flow and the change-party form's local state; every RULE (per-record eligibility, the
// change-party source/date requirement, the coupled timeline event, partial-failure shaping) lives in the
// bulkOperations service it depends down onto. The result is HONEST: the write path is Phase 2, so it says how
// many WOULD change and that nothing is saved yet — it never claims records were changed.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";
const titleMedium =
  "text-[length:var(--md-title-medium-size)] font-medium leading-[var(--md-title-medium-line)] tracking-[var(--md-title-medium-tracking)]";

type Phase =
  | { kind: "idle" }
  | { kind: "confirm"; action: BulkAction; plan: BulkPlan; params?: ChangePartyParams }
  | { kind: "party-form" }
  | { kind: "result"; action: BulkAction; result: BulkCommitResult };

export function BulkActionsBar({
  records,
  onClear,
}: {
  records: readonly PoliticianRecord[];
  onClear: () => void;
}) {
  const [phase, setPhase] = React.useState<Phase>({ kind: "idle" });
  const [pending, setPending] = React.useState(false);
  const parties = React.useMemo(() => listParties(), []);

  // Change-party form state.
  const [partySlug, setPartySlug] = React.useState("");
  const [sourceUrl, setSourceUrl] = React.useState("");
  const [effectiveDate, setEffectiveDate] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);

  function startSimple(action: Exclude<BulkAction, "changeParty">) {
    setPhase({ kind: "confirm", action, plan: planBulkOperation(records, action) });
  }

  function buildPartyParams(): ChangePartyParams | null {
    const party = parties.find((p) => p.slug === partySlug);
    if (!party) return null;
    return {
      partyId: party.slug,
      partyAbbreviation: party.abbreviation,
      partyName: party.name,
      sourceUrl,
      effectiveDate,
    };
  }

  function previewParty() {
    const params = buildPartyParams();
    const plan = planBulkOperation(records, "changeParty", params ?? undefined);
    if (plan.fatalError) {
      setFormError(plan.fatalError);
      return;
    }
    setFormError(null);
    setPhase({ kind: "confirm", action: "changeParty", plan, params: params ?? undefined });
  }

  async function confirm(action: BulkAction, plan: BulkPlan) {
    setPending(true);
    try {
      const result = await commitBulkOperation(plan);
      setPhase({ kind: "result", action, result });
    } catch {
      setPhase({ kind: "result", action, result: { status: "error", message: "The bulk action could not run. Please try again." } });
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setPhase({ kind: "idle" });
    setFormError(null);
  }

  return (
    <section
      aria-label="Bulk actions"
      className="flex flex-col gap-3 rounded-[8px] border border-border bg-secondary p-4 text-secondary-foreground"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn(bodySmall, "font-medium")} aria-live="polite">
          {BULK_ACTIONS.selectedCount(records.length)}
        </p>
        <div className="flex flex-wrap gap-2">
          {phase.kind === "idle" ? (
            <>
              <Button size="sm" variant="outline" onClick={() => startSimple("sendToReview")}>
                {BULK_ACTIONS.actions.sendToReview}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setPhase({ kind: "party-form" })}>
                {BULK_ACTIONS.actions.changeParty}
              </Button>
              <Button size="sm" variant="outline" onClick={() => startSimple("delete")}>
                {BULK_ACTIONS.actions.delete}
              </Button>
            </>
          ) : null}
          <Button size="sm" variant="ghost" onClick={onClear}>
            {BULK_ACTIONS.clear}
          </Button>
        </div>
      </div>

      {phase.kind === "party-form" ? (
        <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-background p-3 text-foreground">
          <h3 className={cn(titleMedium)}>{BULK_ACTIONS.changePartyForm.heading}</h3>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-party">{BULK_ACTIONS.changePartyForm.partyLabel}</Label>
            <select
              id="bulk-party"
              value={partySlug}
              onChange={(e) => setPartySlug(e.target.value)}
              className="w-full max-w-sm rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <option value="">{BULK_ACTIONS.changePartyForm.partyPlaceholder}</option>
              {parties.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.abbreviation} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-source">{BULK_ACTIONS.changePartyForm.sourceLabel}</Label>
            <input
              id="bulk-source"
              type="url"
              inputMode="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              aria-describedby="bulk-source-hint"
              className="w-full max-w-sm rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            />
            <p id="bulk-source-hint" className={cn(bodySmall, "max-w-sm text-muted-foreground")}>
              {BULK_ACTIONS.changePartyForm.sourceHint}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-date">{BULK_ACTIONS.changePartyForm.dateLabel}</Label>
            <input
              id="bulk-date"
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full max-w-[12rem] rounded-[8px] border border-ring bg-background px-3 py-2 text-foreground outline-none focus-visible:border-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            />
          </div>
          {formError ? (
            <p role="alert" className={cn(bodySmall, "text-destructive")}>
              {formError}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button size="sm" onClick={previewParty}>
              {BULK_ACTIONS.changePartyForm.next}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              {BULK_ACTIONS.cancel}
            </Button>
          </div>
        </div>
      ) : null}

      {phase.kind === "confirm" ? (
        <div className="flex flex-col gap-3 rounded-[8px] border border-border bg-background p-3 text-foreground">
          <p className={cn(titleMedium)}>
            {phase.action === "sendToReview"
              ? BULK_ACTIONS.confirm.sendToReview(phase.plan.eligibleCount)
              : phase.action === "delete"
                ? BULK_ACTIONS.confirm.delete(phase.plan.eligibleCount)
                : BULK_ACTIONS.confirm.changeParty(phase.plan.eligibleCount, phase.params?.partyAbbreviation ?? "")}
          </p>
          <p className={cn(bodySmall, "text-muted-foreground")}>
            {BULK_ACTIONS.confirm.eligible(phase.plan.eligibleCount)} · {BULK_ACTIONS.confirm.skipped(phase.plan.skippedCount)}
          </p>
          {phase.action === "delete" ? (
            <p className={cn(bodySmall, "text-muted-foreground")}>{BULK_ACTIONS.confirm.deleteNote}</p>
          ) : null}
          {phase.plan.skippedCount > 0 ? (
            <div className="flex flex-col gap-1">
              <p className={cn(bodySmall, "font-medium")}>{BULK_ACTIONS.confirm.skippedHeading}</p>
              <ul className={cn(bodySmall, "flex flex-col gap-0.5 text-muted-foreground")}>
                {phase.plan.items
                  .filter((i) => !i.eligible)
                  .map((i) => (
                    <li key={i.slug}>
                      {i.fullName} — {i.reason}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={pending || phase.plan.eligibleCount === 0}
              onClick={() => confirm(phase.action, phase.plan)}
            >
              {BULK_ACTIONS.confirm.proceed}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              {BULK_ACTIONS.cancel}
            </Button>
          </div>
        </div>
      ) : null}

      {phase.kind === "result" ? (
        <div className="flex flex-col gap-2 rounded-[8px] border border-border bg-background p-3 text-foreground">
          <p
            role={phase.result.status === "write-path-pending" ? "status" : "alert"}
            aria-live="polite"
            className={cn(bodySmall, phase.result.status === "write-path-pending" ? "text-foreground" : "text-destructive")}
          >
            {phase.result.status === "write-path-pending"
              ? BULK_ACTIONS.result.pending(BULK_ACTIONS.result.changedVerb[phase.action], phase.result.counts.pending)
              : phase.result.status === "nothing-eligible"
                ? BULK_ACTIONS.result.nothingEligible
                : BULK_ACTIONS.result.errorPrefix + phase.result.message}
          </p>
          {phase.result.status === "write-path-pending" && phase.result.counts.skipped > 0 ? (
            <div className="flex flex-col gap-1">
              <p className={cn(bodySmall, "font-medium")}>{BULK_ACTIONS.result.skippedHeading}</p>
              <ul className={cn(bodySmall, "flex flex-col gap-0.5 text-muted-foreground")}>
                {phase.result.items
                  .filter((i) => i.outcome === "skipped")
                  .map((i) => (
                    <li key={i.slug}>
                      {i.fullName} — {i.reason}
                    </li>
                  ))}
              </ul>
            </div>
          ) : null}
          <div>
            <Button size="sm" variant="ghost" onClick={reset}>
              {BULK_ACTIONS.back}
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
