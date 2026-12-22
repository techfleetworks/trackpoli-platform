import * as React from "react";

import { cn } from "@/lib/utils";

// shadcn/ui Textarea, themed to the MD3 grayscale tokens (ADR-0011/ADR-0006) to match Input: outline
// border, field radius, body-medium type; focus moves the border to the on-surface colour; aria-invalid
// draws the 2px error outline (padding reduced 1px so content does not shift). Multi-line counterpart to
// Input, used by the Add/Edit Party form (statement of position, descriptions). Colours come from the
// semantic token utilities, so no colour literal lives here.
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "min-h-[88px] w-full min-w-0 rounded-[var(--md-shape-field)] border border-ring bg-background px-4 py-3 text-foreground outline-none transition-colors",
        "text-[length:var(--md-body-medium-size)] leading-[var(--md-body-medium-line)] tracking-[var(--md-body-medium-tracking)]",
        "placeholder:text-muted-foreground",
        "focus-visible:border-foreground",
        "disabled:cursor-not-allowed disabled:opacity-60",
        "aria-invalid:border-2 aria-invalid:border-destructive aria-invalid:px-[15px] aria-invalid:py-[11px]",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
