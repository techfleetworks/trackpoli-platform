"use client";

import { useMemo, useState, useId } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { listPublishedPoliticians } from "@/services/politicians/publicProfile";
import { BottomNav } from "@/features/public/BottomNav";
import { PublicPoliticianCard } from "./PublicPoliticianCard";
import { directoryCopy } from "./publicPoliticianMessages";

// The public Representatives directory (ADR-0065), the lean entry into the profile so the profile is never
// an orphan route. Client component because the search is live; ALL filtering lives in the
// listPublishedPoliticians service (boundary rule) — this screen is presentation + local search state
// only, and reads the published projection, never the admin tables. Mirrors the Party Directory idiom.

export function PublicPoliticianDirectory() {
  const [search, setSearch] = useState("");
  const searchId = useId();

  const politicians = useMemo(() => listPublishedPoliticians({ search }), [search]);
  const count = politicians.length;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="flex flex-col gap-0.5 bg-primary px-4 py-3 text-primary-foreground">
        <h1 className="font-heading text-[length:var(--text-h4)]! leading-[var(--leading-h4)]! font-bold">
          {directoryCopy.title}
        </h1>
        <p className="text-[length:var(--md-body-small-size)] text-primary-foreground/90">
          {directoryCopy.subtitle}
        </p>
      </header>

      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="px-4 pt-3 pb-2">
          <label htmlFor={searchId} className="sr-only">
            {directoryCopy.searchLabel}
          </label>
          <div className="relative">
            <Search
              size={20}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={directoryCopy.searchPlaceholder}
              className="h-12 pl-11"
            />
          </div>
        </div>

        <div className="px-4 pb-2">
          <p
            aria-live="polite"
            className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground"
          >
            <span className="font-medium text-foreground">{directoryCopy.count(count)}</span> ·
            published records
          </p>
        </div>

        {count === 0 ? (
          <p className="px-4 py-10 text-center text-muted-foreground">
            {directoryCopy.empty(search)}
          </p>
        ) : (
          <ul className="flex flex-col">
            {politicians.map((politician) => (
              <li key={politician.slug}>
                <PublicPoliticianCard politician={politician} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <BottomNav active="reps" />
    </div>
  );
}
