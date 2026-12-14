import * as React from "react";

import { cn } from "@/lib/utils";
import {
  REGISTRATION_STATUS_LABEL,
  SOURCE_STATUS_LABEL,
  type RegistrationStatus,
  type SourceStatus,
} from "@/services/parties/adminPartyTypes";
import { PARTY_LIST } from "./messages";

// Presentational status chips + completeness meter for the admin party screens (Epic 1.5). These are
// non-interactive <span>/<div> elements using ONLY semantic token utilities (no colour literal, no raw
// control), so they are allowed in feature code (decisions.md design-system rule; the gate blocks raw
// CONTROLS and colour literals, not spans). Each variant is distinguished by BORDER STYLE as well as fill,
// and the status word is the visible text — so meaning never rests on colour alone (WCAG 1.4.1). The
// visible text is the label; derived facts (source status) are computed upstream, never set here.

const chipBase =
  "inline-flex items-center rounded-[8px] px-2.5 py-1 whitespace-nowrap text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]";

const filled = "bg-secondary text-secondary-foreground";
const solidOutline = "border border-border bg-card text-foreground";
const dashedOutline = "border border-dashed border-border bg-card text-foreground";

const REGISTRATION_VARIANT: Record<RegistrationStatus, string> = {
  registered: filled,
  suspended: solidOutline,
  deregistered: dashedOutline,
};

export function RegistrationStatusTag({
  status,
  className,
  ...props
}: { status: RegistrationStatus } & React.ComponentProps<"span">) {
  return (
    <span
      data-slot="registration-status-tag"
      data-status={status}
      className={cn(chipBase, REGISTRATION_VARIANT[status], className)}
      {...props}
    >
      {REGISTRATION_STATUS_LABEL[status]}
    </span>
  );
}

const SOURCE_VARIANT: Record<SourceStatus, string> = {
  official: filled,
  "needs-review": solidOutline,
  missing: dashedOutline,
};

export function SourceStatusTag({
  status,
  className,
  ...props
}: { status: SourceStatus } & React.ComponentProps<"span">) {
  return (
    <span
      data-slot="source-status-tag"
      data-status={status}
      className={cn(chipBase, SOURCE_VARIANT[status], className)}
      {...props}
    >
      {SOURCE_STATUS_LABEL[status]}
    </span>
  );
}

/**
 * Data-completeness meter: a visible percentage plus a decorative bar. Exposed to assistive tech as an ARIA
 * meter with an accessible label, so the value is announced without relying on the bar's colour or width.
 */
export function CompletenessMeter({
  value,
  className,
}: {
  /** 0..1 completeness share. */
  value: number;
  className?: string;
}) {
  const pct = Math.round(value * 100);
  return (
    <div
      role="meter"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={PARTY_LIST.completenessLabel(pct)}
      className={cn("flex items-center gap-2", className)}
    >
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-foreground" style={{ width: `${pct}%` }} />
      </div>
      <span
        aria-hidden="true"
        className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground tabular-nums"
      >
        {pct}%
      </span>
    </div>
  );
}
