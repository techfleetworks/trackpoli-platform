import Link from "next/link";
import {
  Home,
  Landmark,
  Users,
  FileText,
  BadgeCheck,
  Menu,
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
// "Sample data" notice — the figures read as real but are plainly labelled as placeholders. Colour via
// semantic tokens only; the app-bar title is a compact wordmark, not a page hero, so the base h1 size is
// overridden to the design-system h4 on mobile (h3 on desktop) — exactly one first-level heading remains.
// Coming-soon areas render for fidelity but are inert and announced to assistive tech — never a dead link
// to a 404 (same contract as BottomNav / PartyDirectory).
//
// Responsive (ADR-0052 direction). One component serves both form factors. On mobile it is the established
// consumer frame: a compact app bar, a single-column Explore list, and the fixed BottomNav. At the md
// breakpoint it becomes a desktop layout: the app bar grows into a horizontal nav bar (DesktopNav, below),
// the content centres in a max-width column, and Explore becomes a two-up grid. Exactly one primary nav is
// in the accessibility tree per breakpoint — BottomNav is md:hidden, DesktopNav is hidden below md.
//
// Design source. Brand is "Bold Pines", applied through the semantic design tokens (src/styles/tokens.css,
// ported from the Figma design-system file 4ktuHgniF8G2HU4Ovzj6gi / ADR-0018) — no colour literal here, so
// a token swap re-themes this screen. There is no dedicated Home frame in the product-screens file
// (IuroXSMAJAc3Eis66839gh) yet, so the layout follows the established consumer-screen conventions of the
// Party Directory (Figma IuroXSMAJAc3Eis66839gh node 1580:2235); replace this reference with the Home node
// when that frame lands and reconcile spacing/surfaces against it.

type NavKey = "home" | "parties" | "reps" | "policies" | "more";

// Icon keys resolve here, keeping the service module pure (same split as the admin navItems/SideNav).
const SECTION_ICONS: Record<string, LucideIcon> = {
  parties: Landmark,
  representatives: Users,
  policies: FileText,
  promises: BadgeCheck,
};

// Desktop primary nav — mirrors BottomNav's items (same labels, icons, and the href-or-coming-soon
// contract) but laid out horizontally in the app bar for wide viewports. BottomNav stays the primary nav on
// mobile. The active item sets aria-current="page" (WCAG 4.1.2); coming-soon items are inert spans that are
// announced, never dead links. Focus ring uses the current (mist) colour so it is visible on the pine bar.
const DESKTOP_NAV: readonly { key: NavKey; label: string; icon: LucideIcon; href?: string }[] = [
  { key: "home", label: "Home", icon: Home, href: "/app" },
  { key: "parties", label: "Parties", icon: Landmark, href: "/app/parties" },
  { key: "reps", label: "Reps", icon: Users },
  { key: "policies", label: "Policies", icon: FileText },
  { key: "more", label: "More", icon: Menu },
];

const desktopItemClass =
  "inline-flex items-center gap-2 rounded-lg px-3 py-2 font-heading text-[length:var(--md-label-large-size)] leading-[var(--md-label-large-line)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current";

function DesktopNav({ active }: { active: NavKey }) {
  return (
    <nav aria-label="Primary" className="hidden md:flex md:items-center md:gap-1">
      {DESKTOP_NAV.map(({ key, label, icon: Icon, href }) => {
        const isActive = key === active;
        const content = (
          <>
            <Icon size={18} aria-hidden="true" className="shrink-0" />
            <span>{label}</span>
          </>
        );

        if (href) {
          return (
            <Link
              key={key}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                desktopItemClass,
                isActive
                  ? "bg-primary-foreground/15 font-semibold"
                  : "opacity-80 hover:bg-primary-foreground/10 hover:opacity-100",
              )}
            >
              {content}
            </Link>
          );
        }

        return (
          <span key={key} aria-disabled="true" className={cn(desktopItemClass, "opacity-55")}>
            {content}
            <span className="sr-only">(coming soon)</span>
          </span>
        );
      })}
    </nav>
  );
}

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
          "h-full transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
        )}
      >
        <SectionBody section={section} />
        <ChevronRight size={20} aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Link>
    );
  }

  return (
    <div aria-disabled="true" className={cn(cardBaseClass, "h-full opacity-60")}>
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
      {/* App bar — compact wordmark on mobile; on desktop it expands into a horizontal nav bar while the
          mobile BottomNav is hidden at md. */}
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-1 px-4 py-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-[length:var(--text-h4)]! leading-[var(--leading-h4)]! font-bold md:text-[length:var(--text-h3)]! md:leading-[var(--leading-h3)]!">
              TrackPoli
            </h1>
            <p className="text-[length:var(--md-body-small-size)] leading-[var(--md-body-small-line)] opacity-90 md:text-[length:var(--md-label-large-size)] md:leading-[var(--md-label-large-line)]">
              Political facts in plain language — with a source for every claim.
            </p>
          </div>
          <DesktopNav active="home" />
        </div>
      </header>

      {/* Scrollable content — single column on mobile, a centered max-width column on desktop */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-5 md:gap-8 md:py-8">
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
            <section aria-label="What we track" className="flex flex-wrap gap-3">
              {stats.map((stat) => (
                <div
                  key={stat.key}
                  className="flex min-w-[140px] flex-1 flex-col gap-0.5 rounded-xl border border-input bg-muted/40 p-4 md:max-w-[220px] md:flex-none"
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

          {/* Explore areas — single-column list on mobile, two-up grid on desktop */}
          <section aria-labelledby="explore-heading" className="flex flex-col gap-3">
            <h2
              id="explore-heading"
              className="font-heading text-[length:var(--md-label-large-size)] leading-[var(--md-label-large-line)] font-semibold text-foreground md:text-[length:var(--text-h4)] md:leading-[var(--leading-h4)]"
            >
              Explore
            </h2>
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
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
      </div>

      {/* Mobile primary nav only; DesktopNav (in the app bar) serves wide viewports. */}
      <div className="md:hidden">
        <BottomNav active="home" />
      </div>
    </div>
  );
}
