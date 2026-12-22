"use client";

import * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { LoadingState, ErrorState, EmptyState } from "@/components/ui/states";
import { cn } from "@/lib/utils";
import {
  LEVELS_OF_OPERATION,
  LEVEL_OF_OPERATION_LABEL,
  REGISTRATION_STATUSES,
  REGISTRATION_STATUS_LABEL,
  SOURCE_STATUSES,
  SOURCE_STATUS_LABEL,
} from "@/services/parties/adminPartyTypes";
import {
  filterAdminParties,
  type AdminPartySort,
  type LevelFacet,
  type RegistrationFacet,
  type SourceFacet,
} from "@/services/parties/filterAdminParties";
import { useAdminParties } from "./useAdminParties";
import { AdminPartyTable } from "./AdminPartyTable";
import { PARTY_LIST, CORRECTIONS } from "./messages";

const PAGE_SIZE = 10;

const titleLarge =
  "text-[length:var(--md-title-large-size)] font-medium leading-[var(--md-title-large-line)] tracking-[var(--md-title-large-tracking)]";
const bodySmall =
  "text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)]";

// The admin Party Directory (Epic 1.5; mirrors `AdminList`). Loads every party row once, then search /
// facet / sort run client-side through the pure `filterAdminParties` (boundary rule: the logic is not in
// this component). It renders the loading / error / empty / no-results states the design requires and
// paginates the result. The manager/admin guard is enforced by the (app) layout + the list service.
export function AdminPartyDirectory() {
  const { parties, status, reload } = useAdminParties();
  const [search, setSearch] = React.useState("");
  const [registration, setRegistration] = React.useState<RegistrationFacet>("all");
  const [level, setLevel] = React.useState<LevelFacet>("all");
  const [sourceStatus, setSourceStatus] = React.useState<SourceFacet>("all");
  const [sort, setSort] = React.useState<AdminPartySort>("recent");
  const [page, setPage] = React.useState(1);

  const rows = React.useMemo(() => parties ?? [], [parties]);
  const filtered = React.useMemo(
    () => filterAdminParties(rows, { search, registration, level, sourceStatus, sort }),
    [rows, search, registration, level, sourceStatus, sort],
  );

  const filtersActive =
    search.trim() !== "" || registration !== "all" || level !== "all" || sourceStatus !== "all";

  // Reset to the first page whenever the filters change — the "adjust state during render" pattern
  // (react.dev/learn/you-might-not-need-an-effect), not an effect, so there is no cascading render.
  const filtersKey = `${search}|${registration}|${level}|${sourceStatus}|${sort}`;
  const [prevFiltersKey, setPrevFiltersKey] = React.useState(filtersKey);
  if (filtersKey !== prevFiltersKey) {
    setPrevFiltersKey(filtersKey);
    setPage(1);
  }
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * PAGE_SIZE;
  const pageRows = filtered.slice(start, start + PAGE_SIZE);

  const clearFilters = () => {
    setSearch("");
    setRegistration("all");
    setLevel("all");
    setSourceStatus("all");
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className={cn(titleLarge, "text-foreground")}>{PARTY_LIST.title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline">
            <Link href="/parties/corrections">{CORRECTIONS.title}</Link>
          </Button>
          <Button asChild>
            <Link href="/parties/new">{PARTY_LIST.add}</Link>
          </Button>
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <Input
            type="search"
            inputMode="search"
            aria-label={PARTY_LIST.searchLabel}
            placeholder={PARTY_LIST.searchPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 max-w-xs"
          />

          <Select value={registration} onValueChange={(v) => setRegistration(v as RegistrationFacet)}>
            <SelectTrigger aria-label={PARTY_LIST.filters.registrationLabel} className="h-11 w-auto min-w-[9rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{`${PARTY_LIST.filters.registrationLabel}: ${PARTY_LIST.filters.all}`}</SelectItem>
              {REGISTRATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {REGISTRATION_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={level} onValueChange={(v) => setLevel(v as LevelFacet)}>
            <SelectTrigger aria-label={PARTY_LIST.filters.levelLabel} className="h-11 w-auto min-w-[8rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{`${PARTY_LIST.filters.levelLabel}: ${PARTY_LIST.filters.all}`}</SelectItem>
              {LEVELS_OF_OPERATION.map((l) => (
                <SelectItem key={l} value={l}>
                  {LEVEL_OF_OPERATION_LABEL[l]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sourceStatus} onValueChange={(v) => setSourceStatus(v as SourceFacet)}>
            <SelectTrigger aria-label={PARTY_LIST.filters.sourceLabel} className="h-11 w-auto min-w-[10rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{`${PARTY_LIST.filters.sourceLabel}: ${PARTY_LIST.filters.all}`}</SelectItem>
              {SOURCE_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {SOURCE_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(v) => setSort(v as AdminPartySort)}>
            <SelectTrigger aria-label={PARTY_LIST.filters.sortLabel} className="h-11 w-auto min-w-[11rem]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">{PARTY_LIST.sort.recent}</SelectItem>
              <SelectItem value="name">{PARTY_LIST.sort.name}</SelectItem>
              <SelectItem value="completeness">{PARTY_LIST.sort.completeness}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {status === "loading" ? (
          <LoadingState label={PARTY_LIST.loading} />
        ) : status === "error" ? (
          <ErrorState
            title={PARTY_LIST.error.title}
            body={PARTY_LIST.error.body}
            action={
              <Button type="button" variant="outline" onClick={() => void reload()}>
                {PARTY_LIST.error.retry}
              </Button>
            }
          />
        ) : rows.length === 0 ? (
          <EmptyState
            title={PARTY_LIST.empty.title}
            body={PARTY_LIST.empty.body}
            action={
              <Button asChild>
                <Link href="/parties/new">{PARTY_LIST.add}</Link>
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={PARTY_LIST.noResults.title}
            body={PARTY_LIST.noResults.body}
            action={
              <Button type="button" variant="outline" onClick={clearFilters}>
                {PARTY_LIST.noResults.clear}
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            <AdminPartyTable parties={pageRows} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className={cn(bodySmall, "text-muted-foreground")} aria-live="polite">
                {PARTY_LIST.count(pageRows.length, filtered.length)}
                {filtersActive ? ` · ${filtered.length} of ${rows.length}` : ""}
              </p>
              {pageCount > 1 ? (
                <nav aria-label="Pagination" className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <span className={cn(bodySmall, "text-muted-foreground")} aria-current="page">
                    Page {safePage} of {pageCount}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={safePage >= pageCount}
                    onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
