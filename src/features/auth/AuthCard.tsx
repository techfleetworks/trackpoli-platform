"use client";

import * as React from "react";

import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import markIcon from "./assets/mark.svg";

// Shared shell for the auth screens (ADR-0028): the centred page, the card, and the brand lockup, built on
// the design-system Card primitive instead of the hand-built authCard.module.css (expand/contract migration,
// ADR-0011 D5). Colour comes from semantic tokens only (bg-primary pine page, bg-card mist surface,
// bg-primary mark, text-foreground name) — no CSS Module and no colour literal in feature code (decisions.md).
// The Bold Pines brand (ADR-0018; Figma 4ktuHgniF8G2HU4Ovzj6gi "Color Usage") reads on the auth screens via a
// green (pine) page background with the light mist card on top — the brand's allowed "mist over pine" pairing,
// so every text run keeps full contrast — plus the Coral accent surfaced on two deliberately TEXT-FREE spots:
// a bar across the card top and a dot on the brand mark. Coral never sits behind text or on an input, because
// the brand forbids coral backgrounds behind text and a coral field outline would read as an error state. The
// card keeps its MD3 shape/elevation via the retained --md-shape-card / --md-elevation-card tokens.
function AuthCard({
  children,
  brandCentered = false,
  className,
  ...props
}: React.ComponentProps<typeof Card> & { brandCentered?: boolean }) {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-primary p-6">
      <Card
        className={cn(
          "relative overflow-hidden w-[480px] max-w-full gap-[22px] rounded-[var(--md-shape-card)] border-0 p-10 shadow-[var(--md-elevation-card)]",
          className,
        )}
        {...props}
      >
        {/* Bold Pines coral accent — a 5px bar across the card top. Decorative (aria-hidden) and text-free, so
            it stays within the brand's coral-usage rules; overflow-hidden clips it to the card's rounded top. */}
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[5px] bg-coral" />
        <div className={cn("flex items-center gap-3", brandCentered && "justify-center")}>
          <span className="relative flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-primary">
            <Icon src={markIcon} size={22} />
            {/* Coral brand dot — decorative, text-free; the mist border separates it from the mark. */}
            <span
              aria-hidden="true"
              className="absolute -top-1 -right-1 size-[11px] rounded-full border-2 border-card bg-coral"
            />
          </span>
          <span className="font-sans text-base font-medium text-foreground">TrackPoli Admin</span>
        </div>
        {children}
      </Card>
    </main>
  );
}

// The centred footer note under an auth card (e.g. the invitation-only line).
function AuthCardFooter({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p className={cn("m-0 text-center text-sm text-muted-foreground", className)} {...props} />
  );
}

export { AuthCard, AuthCardFooter };
