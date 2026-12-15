"use client";

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/formatDate";
import { SOURCE_STATUS_LABEL, type SourceStatus } from "@/services/parties/adminPartyTypes";
import { SourceStatusTag } from "./AdminPartyBadges";
import { useCorrectionsQueue } from "./useCorrectionsQueue";
import { CORRECTIONS } from "./messages";

// Corrections queue (Epic 1.5, ADR-0052): the cross-party editorial work list. It reads the derived queue
// (sources still needing attention) from the service via `useCorrectionsQueue`, shows loading/ready/error/
// empty states, lets an editor filter by status, and routes each row straight to that party's Sources &
// verification manager. All derivation lives in the service; this is presentation + local filter state.

const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const ATTENTION_STATUSES = ["needs-review", "missing"] as const;
type AttentionFilter = "all" | (typeof ATTENTION_STATUSES)[number];
const FILTER_OPTIONS: readonly { value: AttentionFilter; label: string }[] = [
  { value: "all", label: CORRECTIONS.filterAll },
  ...ATTENTION_STATUSES.map((s) => ({ value: s as AttentionFilter, label: SOURCE_STATUS_LABEL[s] })),
];

export function CorrectionsQueue() {
  const { rows, status, reload } = useCorrectionsQueue();
  const [filter, setFilter] = React.useState<AttentionFilter>("all");
  const filterId = React.useId();

  const visible = React.useMemo(
    () => (rows ?? []).filter((r) => filter === "all" || r.sourceStatus === (filter as SourceStatus)),
    [rows, filter],
  );

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb" className={cn(bodySmall, "text-muted-foreground")}>
        <Link href="/parties" className="underline-offset-4 hover:underline">
          Parties
        </Link>
      </nav>

      <header className="flex flex-col gap-2">
        <h1 className="text-[length:var(--md-headline-medium-size)] font-normal leading-[var(--md-headline-medium-line)] text-foreground">
          {CORRECTIONS.title}
        </h1>
        <p className={cn(bodySmall, "max-w-prose text-muted-foreground")}>{CORRECTIONS.intro}</p>
      </header>

      {status === "loading" ? <LoadingState label={CORRECTIONS.loading} /> : null}

      {status === "error" ? (
        <ErrorState
          title={CORRECTIONS.error.title}
          body={CORRECTIONS.error.body}
          action={
            <Button type="button" variant="outline" onClick={reload}>
              {CORRECTIONS.error.retry}
            </Button>
          }
        />
      ) : null}

      {status === "ready" && rows && rows.length === 0 ? (
        <EmptyState title={CORRECTIONS.empty.title} body={CORRECTIONS.empty.body} />
      ) : null}

      {status === "ready" && rows && rows.length > 0 ? (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={filterId}>{CORRECTIONS.filterLabel}</Label>
              <Select value={filter} onValueChange={(v) => setFilter(v as AttentionFilter)}>
                <SelectTrigger id={filterId} className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FILTER_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className={cn(bodySmall, "text-muted-foreground")} aria-live="polite">
              {CORRECTIONS.count(visible.length, rows.length)}
            </p>
          </div>

          {visible.length === 0 ? (
            <EmptyState title={CORRECTIONS.noResults.title} body={CORRECTIONS.noResults.body} />
          ) : (
            <div className="overflow-x-auto rounded-[var(--md-shape-field)] border border-border">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">{CORRECTIONS.title}</caption>
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.party}</th>
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.source}</th>
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.status}</th>
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.verified}</th>
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.corrections}</th>
                    <th scope="col" className="p-3 font-medium">{CORRECTIONS.columns.actions}</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={`${row.partySlug}-${row.sourceId}`} className="border-b border-border last:border-0">
                      <td className="p-3">
                        <span className="font-medium text-foreground">{row.partyName}</span>
                        <span className={cn(bodySmall, "block text-muted-foreground")}>{row.partyAbbreviation}</span>
                      </td>
                      <td className="p-3">{row.sourceTitle}</td>
                      <td className="p-3"><SourceStatusTag status={row.sourceStatus} /></td>
                      <td className={cn(bodySmall, "p-3 text-muted-foreground")}>
                        {row.lastVerifiedDate ? formatDate(row.lastVerifiedDate) : CORRECTIONS.neverVerified}
                      </td>
                      <td className={cn(bodySmall, "p-3 text-muted-foreground")}>
                        {CORRECTIONS.correctionsCount(row.correctionCount)}
                      </td>
                      <td className="p-3">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/parties/${row.partySlug}/sources`}>{CORRECTIONS.manage}</Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
