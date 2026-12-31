import * as React from "react";

import { cn } from "@/lib/utils";

// StatusTag — the admin account-status chip (TP1-07; Figma 689:62, variants 917:65411/65413/65415). The
// three admin statuses from the admin_status enum (migration 001): Active is a filled secondary-container
// chip; Invited is a solid-outline chip; Deactivated is a dashed-outline chip (the design distinguishes the
// two non-active states by border style, so a screen reader is not relied on for colour — WCAG 1.4.1). The
// status word is the text, so the chip is not colour-only. Colour via semantic tokens; label-small type.
//
// Scope: the admin account statuses (StatusTag) and the record/workflow statuses (RecordStatusTag). Both
// put the status WORD in the chip and distinguish the states by fill/border style as well as colour, so the
// chip never relies on colour alone (WCAG 1.4.1). Colour via semantic tokens; label-small type.

export type AdminStatusValue = "active" | "invited" | "deactivated";

const VARIANT: Record<AdminStatusValue, { label: string; className: string }> = {
  active: { label: "Active", className: "bg-secondary text-secondary-foreground" },
  invited: { label: "Invited", className: "border border-border bg-card text-foreground" },
  deactivated: { label: "Deactivated", className: "border border-dashed border-border bg-card text-foreground" },
};

export function StatusTag({
  status,
  className,
  ...props
}: { status: AdminStatusValue } & React.ComponentProps<"span">) {
  const variant = VARIANT[status];
  return (
    <span
      data-slot="status-tag"
      data-status={status}
      className={cn(
        "inline-flex items-center rounded-[8px] px-2.5 py-1 whitespace-nowrap",
        "text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]",
        variant.className,
        className,
      )}
      {...props}
    >
      {variant.label}
    </span>
  );
}

// The record lifecycle statuses (ADR-0051, closed decision Q-2-05): the six states an admin record moves
// through. draft/awaiting_review/needs_correction are pre-publication working states (outline chips, so they
// read as "not live"); verified is a filled secondary chip (checked, not yet public); published is the only
// filled-primary chip (it is the live, public state); rejected is a muted chip. The word carries the meaning,
// so a reader is never asked to tell the states apart by colour.
export type RecordStatusValue =
  | "draft"
  | "awaiting_review"
  | "verified"
  | "published"
  | "needs_correction"
  | "rejected";

const RECORD_VARIANT: Record<RecordStatusValue, { label: string; className: string }> = {
  draft: { label: "Draft", className: "border border-dashed border-border bg-card text-foreground" },
  awaiting_review: { label: "Awaiting review", className: "border border-border bg-card text-foreground" },
  needs_correction: {
    label: "Needs correction",
    className: "border border-border bg-card text-foreground",
  },
  verified: { label: "Verified", className: "bg-secondary text-secondary-foreground" },
  published: { label: "Published", className: "bg-primary text-primary-foreground" },
  rejected: { label: "Rejected", className: "bg-muted text-muted-foreground" },
};

export function RecordStatusTag({
  status,
  className,
  ...props
}: { status: RecordStatusValue } & React.ComponentProps<"span">) {
  const variant = RECORD_VARIANT[status];
  return (
    <span
      data-slot="record-status-tag"
      data-status={status}
      className={cn(
        "inline-flex items-center rounded-[8px] px-2.5 py-1 whitespace-nowrap",
        "text-[length:var(--md-label-small-size)] font-medium leading-[var(--md-label-small-line)] tracking-[var(--md-label-small-tracking)]",
        variant.className,
        className,
      )}
      {...props}
    >
      {variant.label}
    </span>
  );
}
