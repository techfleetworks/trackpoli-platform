"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Sparkles } from "lucide-react";

import { Checkbox } from "@/components/ui/checkbox";
import { RecordStatusTag } from "@/components/ui/status-tag";
import { cn } from "@/lib/utils";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import { isAiOrigin } from "@/services/politicians/recordOrigin";
import { POLITICIANS_LIST } from "./politicianListMessages";
import { BULK_ACTIONS } from "./bulkActionsMessages";

/** Optional row-selection wiring (§4.13, P2). When present, a leading checkbox column is rendered; when absent,
 *  the table is read-only exactly as before. */
export interface TableSelection {
  readonly selectedSlugs: ReadonlySet<string>;
  readonly onToggle: (slug: string) => void;
  readonly onToggleAll: (checked: boolean) => void;
}

// The admin Politicians list table (§4.1, Figma P1). A semantic <table> so screen readers get the
// header/row/cell relationships for free (universal-accessibility-wcag); scope="col" headers label every
// column. Trust signals (no sources, source issue, missing fields, AI-populated) render as VISIBLE,
// word-labelled markers rather than hover-only tooltips, so they reach keyboard and touch users too (the
// Figma P21–P23 tooltips are a mouse affordance; the information itself must not be mouse-only — WCAG 1.4.13 /
// 2.1.1). Read-only in this slice: the row ⋯ actions arrive with the write path in a later PR.

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

function fmtLastChecked(iso: string | undefined): string {
  if (!iso) return POLITICIANS_LIST.unavailable;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? POLITICIANS_LIST.unavailable : dateFmt.format(d);
}

const bodyMedium =
  "text-[length:var(--md-body-medium-size)] leading-[var(--md-body-medium-line)] tracking-[var(--md-body-medium-tracking)]";
const labelMedium =
  "text-[length:var(--md-label-medium-size)] font-medium leading-[var(--md-label-medium-line)] tracking-[var(--md-label-medium-tracking)]";
const labelSmall =
  "text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]";

/** A small inline marker with an icon + word (never icon-only, never colour-only). */
function Marker({
  tone,
  icon,
  children,
}: {
  tone: "warning" | "muted" | "accent";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const toneClass =
    tone === "warning"
      ? "text-foreground"
      : tone === "accent"
        ? "text-foreground"
        : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap", labelSmall, toneClass)}>
      <span aria-hidden="true" className="inline-flex">
        {icon}
      </span>
      {children}
    </span>
  );
}

function SourcesCell({ record }: { record: PoliticianRecord }) {
  if (record.sourceCount === 0) {
    return (
      <Marker tone="warning" icon={<AlertTriangle size={14} />}>
        {POLITICIANS_LIST.sources.none}
      </Marker>
    );
  }
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className="text-foreground">{POLITICIANS_LIST.sources.count(record.sourceCount)}</span>
      {record.hasSourceProblem ? (
        <Marker tone="warning" icon={<AlertTriangle size={14} />}>
          {POLITICIANS_LIST.sources.problem}
        </Marker>
      ) : null}
    </span>
  );
}

export function PoliticiansTable({
  politicians,
  selection,
}: {
  politicians: readonly PoliticianRecord[];
  selection?: TableSelection;
}) {
  const cols = POLITICIANS_LIST.columns;
  const th = cn("px-4 py-3 text-left whitespace-nowrap text-muted-foreground", labelMedium);
  const td = cn("px-4 py-3 align-top", bodyMedium, "text-foreground");
  const allSelected =
    selection !== undefined && politicians.length > 0 && politicians.every((p) => selection.selectedSlugs.has(p.slug));
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px] border-collapse">
        <caption className="sr-only">{POLITICIANS_LIST.title}</caption>
        <thead>
          <tr className="border-b border-border">
            {selection ? (
              <th scope="col" className={cn(th, "w-10")}>
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(c) => selection.onToggleAll(c === true)}
                  aria-label={BULK_ACTIONS.selectAllLabel}
                />
              </th>
            ) : null}
            <th scope="col" className={th}>
              {cols.name}
            </th>
            <th scope="col" className={th}>
              {cols.party}
            </th>
            <th scope="col" className={th}>
              {cols.location}
            </th>
            <th scope="col" className={th}>
              {cols.status}
            </th>
            <th scope="col" className={th}>
              {cols.sources}
            </th>
            <th scope="col" className={th}>
              {cols.lastChecked}
            </th>
          </tr>
        </thead>
        <tbody>
          {politicians.map((p) => (
            <tr key={p.slug} className="border-b border-border last:border-0 hover:bg-muted/40">
              {selection ? (
                <td className={cn(td, "w-10")}>
                  <Checkbox
                    checked={selection.selectedSlugs.has(p.slug)}
                    onCheckedChange={() => selection.onToggle(p.slug)}
                    aria-label={BULK_ACTIONS.selectRowLabel(p.fullName)}
                  />
                </td>
              ) : null}
              <td className={td}>
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Link
                      href={`/politicians/${p.slug}`}
                      className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    >
                      {p.fullName}
                    </Link>
                    {isAiOrigin(p.origin) ? (
                      <Marker tone="accent" icon={<Sparkles size={14} />}>
                        {POLITICIANS_LIST.aiPopulated}
                      </Marker>
                    ) : null}
                  </span>
                  <span className="text-muted-foreground">{p.office}</span>
                  {p.missingFields.length > 0 ? (
                    <Marker tone="warning" icon={<AlertTriangle size={14} />}>
                      {POLITICIANS_LIST.missingFields(p.missingFields.length)}
                    </Marker>
                  ) : null}
                </div>
              </td>
              <td className={cn(td, "whitespace-nowrap")}>
                <span className="font-medium text-foreground">{p.partyAbbreviation}</span>
                <span className="block text-muted-foreground">{p.partyName}</span>
              </td>
              <td className={cn(td, "whitespace-nowrap text-muted-foreground")}>
                <span className="block text-foreground">{p.constituency}</span>
                <span className="block">{p.lga ? `${p.lga}, ${p.state}` : p.state}</span>
              </td>
              <td className={td}>
                <RecordStatusTag status={p.status} />
              </td>
              <td className={td}>
                <SourcesCell record={p} />
              </td>
              <td className={cn(td, "whitespace-nowrap text-muted-foreground")}>
                {fmtLastChecked(p.lastCheckedAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
