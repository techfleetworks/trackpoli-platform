"use client";

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import { listPoliticians, type StatusFilter } from "@/services/politicians/listPoliticians";
import { PoliticiansTable } from "./PoliticiansTable";
import { BulkActionsBar } from "./BulkActionsBar";
import { POLITICIANS_LIST } from "./politicianListMessages";

// The admin Politicians list screen (§4.1, Figma P1). All filtering/search lives in the listPoliticians
// service (boundary rule: the screen holds UI state, the service holds the query); this component is
// presentation + local state only. Read-only in this slice — it reads the fixture-backed projection
// synchronously, so there is no fetch and therefore no loading/error state here; those arrive when the reader
// becomes the async Supabase view (same signature). Row actions, bulk select and saved views (P2–P33) are
// later PRs that depend on the write/workflow path. Colour via semantic tokens only.

const titleLarge =
  "text-[length:var(--md-title-large-size)] font-medium leading-[var(--md-title-large-line)] tracking-[var(--md-title-large-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: POLITICIANS_LIST.tabs.all },
  { value: "draft", label: POLITICIANS_LIST.tabs.draft },
  { value: "awaiting_review", label: POLITICIANS_LIST.tabs.awaiting_review },
  { value: "verified", label: POLITICIANS_LIST.tabs.verified },
  { value: "published", label: POLITICIANS_LIST.tabs.published },
  { value: "needs_correction", label: POLITICIANS_LIST.tabs.needs_correction },
  { value: "rejected", label: POLITICIANS_LIST.tabs.rejected },
];

export function PoliticiansList() {
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [selectedSlugs, setSelectedSlugs] = React.useState<ReadonlySet<string>>(new Set());

  // The whole projection, for the total and the per-status tab counts.
  const all = React.useMemo(() => listPoliticians(), []);
  const counts = React.useMemo(() => {
    const byStatus = (s: StatusFilter) =>
      s === "all" ? all.length : all.filter((p) => p.status === s).length;
    return Object.fromEntries(FILTERS.map((f) => [f.value, byStatus(f.value)])) as Record<
      StatusFilter,
      number
    >;
  }, [all]);

  const filtered = React.useMemo(
    () => listPoliticians({ search: query, status }),
    [query, status],
  );

  const filtersActive = query.trim() !== "" || status !== "all";

  // Selection operates over the currently filtered rows (you can only act on what you can see).
  const selectedRecords = React.useMemo(
    () => filtered.filter((p) => selectedSlugs.has(p.slug)),
    [filtered, selectedSlugs],
  );
  function toggle(slug: string) {
    setSelectedSlugs((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }
  function toggleAll(checked: boolean) {
    setSelectedSlugs(checked ? new Set(filtered.map((p) => p.slug)) : new Set());
  }
  const clearSelection = React.useCallback(() => setSelectedSlugs(new Set()), []);

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={cn(titleLarge, "text-foreground")}>{POLITICIANS_LIST.title}</h1>
        <Button asChild>
          <Link href="/politicians/new">{POLITICIANS_LIST.addPolitician}</Link>
        </Button>
      </header>

      <div className="flex flex-col gap-4">
        <Input
          type="search"
          inputMode="search"
          aria-label={POLITICIANS_LIST.searchLabel}
          placeholder={POLITICIANS_LIST.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-sm"
        />

        <div
          role="group"
          aria-label="Filter by status"
          className="flex flex-wrap gap-1 overflow-x-auto border-b border-border"
        >
          {FILTERS.map((f) => {
            const selected = status === f.value;
            return (
              <Button
                key={f.value}
                type="button"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => setStatus(f.value)}
                className={cn(
                  "h-auto rounded-none px-4 py-2.5 whitespace-nowrap",
                  "border-b-[3px] border-transparent",
                  selected ? "border-foreground text-foreground font-semibold" : "text-muted-foreground",
                )}
              >
                {f.label}
                <span className="ml-1.5 text-muted-foreground">{counts[f.value]}</span>
              </Button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title={POLITICIANS_LIST.empty.title}
            body={POLITICIANS_LIST.empty.body}
            action={
              filtersActive ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                  }}
                >
                  {POLITICIANS_LIST.empty.clear}
                </Button>
              ) : (
                <Button asChild>
                  <Link href="/politicians/new">{POLITICIANS_LIST.empty.addFirst}</Link>
                </Button>
              )
            }
          />
        ) : (
          <div className="flex flex-col gap-2">
            {selectedRecords.length > 0 ? (
              <BulkActionsBar records={selectedRecords} onClear={clearSelection} />
            ) : null}
            <PoliticiansTable
              politicians={filtered}
              selection={{ selectedSlugs, onToggle: toggle, onToggleAll: toggleAll }}
            />
            <p className={cn(bodySmall, "text-muted-foreground")} aria-live="polite">
              {POLITICIANS_LIST.count(filtered.length, all.length)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
