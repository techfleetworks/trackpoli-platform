import Link from "next/link";
import {
  Landmark,
  Users,
  FileText,
  BadgeCheck,
  ChevronRight,
  FlaskConical,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getHomeSummary } from "@/services/home/getHomeSummary";
import type { HomeSection } from "@/services/home/homeTypes";
import { BottomNav } from "@/features/public/BottomNav";

// The public Home screen (Phase 3) — the consumer landing surface, reached at /app and wired to the Home
// tab in the BottomNav. A server component: it renders the published Home projection with no live state, so
// nothing here is interactive (search/filter live on their own screens). All data comes from getHomeSummary
// (boundary rule: the screen is presentation only). The headline counts are fixture-backed today (Supabase
// has no public content projection yet), so when the reader reports dataSource "sample" the screen shows a
// "Sample data" notice — the figures read as real but are plainly labelled as placeholders. Colour via semantic tokens only; the app-bar title is a
// compact title, not the page hero, so the base h1 size is overridden to the design-system h4 (as the Party
// Directory header does). Coming-soon areas render for fidelity but are inert and announced to assistive tech
// — never a dead link to a 404 (same contract as BottomNav / PartyDirectory).
//
// Design source. Brand is "Bold Pines", applied through the semantic design tokens (src/styles/tokens.css,
// ported from the Figma design-system file 4ktuHgniF8G2HU4Ovzj6gi / ADR-0018) — no colour literal here, so
// a token swap re-themes this screen. There is no dedicated Home frame in the product-screens file
// (IuroXSMAJAc3Eis66839gh) yet, so the layout follows the established consumer-screen conventions of the
// Party Directory (Figma IuroXSMAJAc3Eis66839gh node 1580:2235); replace this reference with the Home node
// when that frame lands and reconcile spacing/surfaces against it.

// Icon keys resolve here, keeping the service module pure (same split as the admin navItems/SideNav).
const SECTION_ICONS: Record<string, LucideIcon> = {
  parties: Landmark,
  representatives: Users,
  policies: FileText,
  promises: BadgeCheck,
};

const cardBaseClass =
  "flex items-center gap-3 rounded-xl border border-input bg-background p-4 text-left";

function SectionIcon({ sectionKey }: { sectionKey: string }) {
  const Icon = SECTION_ICONS[sectionKey] ?? Landmark;
  return (
    <span
      aria-hidden="true"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-secondary text-secondary-foreground"
    >
      <Icon size={22} />
    </span>
  );
}

function SectionBody({ section }: { section: HomeSection }) {
  return (
    <>
      <SectionIcon sectionKey={section.key} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-heading font-semibold text-foreground">{section.label}</span>
        <span className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground">
          {section.description}
        </span>
      </span>
    </>
  );
}

function SectionCard({ section }: { section: HomeSection }) {
  if (section.status === "live" && section.href) {
    return (
      <Link
        href={section.href}
        className={cn(
          cardBaseClass,
          "transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
        )}
      >
        <SectionBody section={section} />
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Link>
    );
  }

  return (
    <div aria-disabled="true" className={cn(cardBaseClass, "opacity-60")}>
      <SectionBody section={section} />
      <span className="text-[length:var(--md-body-small-size)] text-muted-foreground">Soon</span>
      <span className="sr-only">(coming soon)</span>
    </div>
  );
}

export function HomeScreen() {
  const { sections, stats, dataSource } = getHomeSummary();

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      {/* App bar */}
      <header className="bg-primary px-4 py-4 text-primary-foreground">
        <h1 className="font-heading text-[length:var(--text-h4)]! leading-[var(--leading-h4)]! font-bold">
          TrackPoli
        </h1>
        <p className="mt-1 text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] opacity-90">
          Political facts in plain language — with a source for every claim.
        </p>
      </header>

      {/* Scrollable content */}
      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-4 py-5">
        {/* Sample-data notice — shown while the figures are fixture-backed, so they are never mistaken for
            live data. role="alert" (Alert) announces it to assistive tech. Drops when dataSource is "live". */}
        {dataSource === "sample" && (
          <Alert>
            <FlaskConical aria-hidden="true" />
            <AlertDescription>
              Sample data — these figures are placeholders until live data is connected.
            </AlertDescription>
          </Alert>
        )}

        {/* Headline counts */}
        {stats.length > 0 && (
          <section aria-label="What we track" className="flex gap-3">
            {stats.map((stat) => (
              <div
                key={stat.key}
                className="flex flex-1 flex-col gap-0.5 rounded-xl border border-input bg-muted/40 p-4"
              >
                <span className="font-heading text-[length:var(--text-h3)] leading-[var(--leading-h3)] font-bold text-foreground">
                  {stat.value.toLocaleString("en-NG")}
                </span>
                <span className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground">
                  {stat.label}
                </span>
              </div>
            ))}
          </section>
        )}

        {/* Explore areas */}
        <section aria-labelledby="explore-heading" className="flex flex-col gap-3">
          <h2
            id="explore-heading"
            className="font-heading text-[length:var(--md-label-large-size)] leading-[var(--md-label-large-line)] font-semibold text-foreground"
          >
            Explore
          </h2>
          <ul className="flex flex-col gap-3">
            {sections.map((section) => (
              <li key={section.key}>
                <SectionCard section={section} />
              </li>
            ))}
          </ul>
        </section>

        <p className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] text-muted-foreground">
          Every figure on TrackPoli links back to its source. Labels reflect source status, not a
          judgement that a claim is true.
        </p>
      </div>

      <BottomNav active="home" />
    </div>
  );
}
