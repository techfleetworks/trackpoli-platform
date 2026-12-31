import { ExternalLink } from "lucide-react";

import type { PublicSource } from "@/services/politicians/publicProfileTypes";
import { profileCopy } from "./publicPoliticianMessages";

// A per-claim source citation (ADR-0065). TrackPoli is source-backed, so every published claim that
// carries a source renders one of these. The link is a SAFE external link: rel="noopener noreferrer"
// (owasp-secure-coding-bdd — a new tab must not get a handle on window.opener), target="_blank" with an
// accessible-name suffix so screen-reader users know it opens a new tab (WCAG 3.2.5). Publisher and date
// are plain text beside the link so the citation reads as a sentence, not a bare URL.

export function SourceCite({ source }: { source: PublicSource }) {
  const meta = [source.publisher, source.date].filter(Boolean).join(" · ");
  return (
    <p className="mt-1 text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground">
      <span className="font-medium text-foreground">{profileCopy.sourcePrefix}</span>{" "}
      <a
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-primary underline decoration-from-font underline-offset-2 hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {source.label}
        <ExternalLink size={13} aria-hidden="true" className="shrink-0" />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
      {meta ? <span className="text-muted-foreground"> — {meta}</span> : null}
    </p>
  );
}
