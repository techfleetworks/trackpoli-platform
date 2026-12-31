import Link from "next/link";
import { ChevronRight, BadgeCheck } from "lucide-react";

import type { PublicPolitician } from "@/services/politicians/publicProfileTypes";
import { sourceStatusCopy } from "./publicPoliticianMessages";

// A single row in the public Representatives directory (ADR-0065), modelled on the Party Directory's
// PartyCard. The whole row is one link to the profile, so its accessible name is the name plus office and
// source-status text (never a chevron-only target). The avatar shows the party abbreviation; the source
// chip reports source state in words + icon, never colour alone (WCAG 1.1.1 / 1.4.1).

function initials(abbr: string): string {
  return abbr.slice(0, 4);
}

export function PublicPoliticianCard({ politician }: { politician: PublicPolitician }) {
  const status = sourceStatusCopy[politician.sourceStatus];
  const verified = politician.sourceStatus === "verified";

  return (
    <Link
      href={`/app/politicians/${politician.slug}`}
      className={
        "flex items-center gap-3 border-b border-input bg-background px-4 py-3 " +
        "transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      }
    >
      <span
        aria-hidden="true"
        className={
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-secondary " +
          "font-heading text-[length:var(--md-label-large-size)] font-semibold text-secondary-foreground"
        }
      >
        {initials(politician.partyAbbreviation)}
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate font-heading font-semibold leading-tight text-foreground">
          {politician.fullName}
        </span>
        <span className="truncate text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] tracking-[var(--md-body-small-tracking)] text-muted-foreground">
          {politician.partyAbbreviation} · {politician.office}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-[8px] px-2 py-0.5 text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground">
            {verified ? <BadgeCheck size={13} aria-hidden="true" /> : null}
            {status.label}
          </span>
        </span>
      </span>

      <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted-foreground" />
    </Link>
  );
}
