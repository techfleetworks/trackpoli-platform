import * as React from "react";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

// The `✦ AI-populated` field badge (§4.11 / 6.4.2). Marks a field whose value was AI-populated and names the
// SOURCE it came from, so the provenance is visible (acceptance 6.4). The word "AI-populated" carries the
// meaning — the icon is decorative (aria-hidden) and colour is never the only signal (WCAG 1.4.1). When a
// source is given it is appended as readable text, not a tooltip, so a screen-reader user hears it too.

const badgeClass =
  "inline-flex items-center gap-1 rounded-[8px] border border-border bg-secondary px-2 py-0.5 text-secondary-foreground " +
  "text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]";

export function AiPopulatedBadge({ source, className }: { source?: string; className?: string }) {
  return (
    <span data-slot="ai-populated-badge" className={cn(badgeClass, className)}>
      <Sparkles size={13} aria-hidden="true" />
      <span>AI-populated{source ? <span className="font-normal text-muted-foreground"> · {source}</span> : null}</span>
    </span>
  );
}
