import type { HomeSummary, HomeSection } from "./homeTypes";
import { listParties } from "@/services/parties/listParties";

// The public Home reader. Pure (no React, no DOM — services AGENTS.md), so it runs in Node tests and on the
// server page alike. It assembles the consumer landing projection: the catalogue of top-level areas plus the
// headline counts.
//
// Data source (current state). Supabase holds only auth/admin tables — there is NO public content projection
// yet. So the counts are read from the fixture stand-in: the live party total comes from `listParties()`, the
// parties projection's sole owner (one-owner rule, decisions.md), NOT re-queried or duplicated here. Because
// those figures are placeholders, the reader marks the projection `dataSource: "sample"` and the screen shows
// a "Sample data" notice so no one mistakes them for live figures. When the Supabase published views land
// behind the same reader signatures, flip `dataSource` to "live" (the label drops) with no other UI change.
//
// Only areas with a published projection get a stat; the rest (Representatives, Policies, Promises) have no
// reader yet, so they contribute none rather than a faked number. An area's "live"/"coming-soon" status is a
// routing fact (does its screen exist?), not Supabase data.

// Area catalogue. Only "Parties" resolves to a built screen in this slice; the rest render for fidelity and
// are announced as "coming soon" (same contract as BottomNav / PartyDirectory). Copy is plain-language, per
// the product brief (CLAUDE.md). Design source: consumer screens in Figma file IuroXSMAJAc3Eis66839gh (no
// dedicated Home frame yet — the Home layout follows the Party Directory, node 1580:2235).
const SECTION_CATALOGUE: readonly Omit<HomeSection, "status">[] = [
  {
    key: "parties",
    label: "Parties",
    description: "Every registered political party, with sources for each fact.",
    icon: "parties",
    href: "/app/parties",
  },
  {
    key: "representatives",
    label: "Representatives",
    description: "The people who hold office — who they are and what they have done.",
    icon: "representatives",
  },
  {
    key: "policies",
    label: "Policies",
    description: "What was promised, in plain language, and where it stands.",
    icon: "policies",
  },
  {
    key: "promises",
    label: "Promises",
    description: "Pledges tracked over time — kept, broken or still in progress.",
    icon: "promises",
  },
] as const;

/**
 * Build the Home projection. A section is "live" when the catalogue gives it an `href` (its screen exists);
 * otherwise "coming-soon". Counts are read through each area's own owner (parties via `listParties`) and the
 * projection is flagged `dataSource: "sample"` because those readers return the fixture stand-in today — the
 * screen renders a "Sample data" notice accordingly. Flip the flag to "live" here when the readers return a
 * real Supabase published projection.
 */
export function getHomeSummary(): HomeSummary {
  const sections = SECTION_CATALOGUE.map((section) => ({
    ...section,
    status: section.href ? ("live" as const) : ("coming-soon" as const),
  }));

  const registeredParties = listParties({ registration: "registered" }).length;

  return {
    sections,
    stats: [
      { key: "registered-parties", label: "Registered parties", value: registeredParties },
    ],
    dataSource: "sample",
  };
}
