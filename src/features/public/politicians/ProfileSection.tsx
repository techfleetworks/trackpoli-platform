import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

// One collapsible profile section (ADR-0065). Built on the NATIVE <details>/<summary> disclosure, so the
// whole profile is readable and operable with zero JavaScript — the lowest-bandwidth, most accessible
// realisation of the redesign's "collapsed accordion" IA. Keyboard (Enter/Space toggle) and screen-reader
// semantics come free from the native element; there is no ARIA disclosure wiring to get wrong. Collapsed
// by default (low-bandwidth), matching the Figma prototype. The section title is a real <h2> inside the
// summary so screen-reader heading navigation lists every section. Colour via semantic tokens only; the
// chevron is decorative (the open/closed state is conveyed by the native control, not colour — WCAG 1.4.1).

export function ProfileSection({
  title,
  count,
  defaultOpen = false,
  children,
}: {
  title: string;
  /** Optional item count shown beside the title, e.g. the number of promises. */
  count?: number;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="group border-b border-input bg-background [&_summary::-webkit-details-marker]:hidden"
    >
      <summary
        className={cn(
          "flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3",
          "transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
        )}
      >
        <h2 className="font-heading text-[length:var(--md-title-medium-size)] font-semibold leading-tight text-foreground">
          {title}
          {typeof count === "number" ? (
            <span className="ml-2 font-sans text-[length:var(--md-body-small-size)] font-normal text-muted-foreground">
              {count}
            </span>
          ) : null}
        </h2>
        <ChevronDown
          size={20}
          aria-hidden="true"
          className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}
