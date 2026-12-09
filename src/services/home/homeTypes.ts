// Public Home screen domain types (Phase 3). These describe the published projection a public reader
// sees on the consumer landing screen — the catalogue of top-level areas and a few headline counts —
// never the admin draft/workflow tables (decisions.md: "Public pages read only a published, denormalized
// projection"). Types live beside the service (services AGENTS.md), never imported from a component.
//
// Screen: product-screens Figma file IuroXSMAJAc3Eis66839gh (consumer surface; no dedicated Home frame yet
// — modelled on the Party Directory, node 1580:2235). Brand tokens: design-system file 4ktuHgniF8G2HU4Ovzj6gi.

/**
 * Whether a top-level area has a screen a reader can open yet. `"live"` carries an `href`; `"coming-soon"`
 * renders for fidelity but is inert and announced to assistive tech (never a dead link to a 404) — the same
 * contract the BottomNav and Party Directory already use for not-yet-built destinations.
 */
export type SectionStatus = "live" | "coming-soon";

/**
 * One top-level area shown on the Home screen. `icon` is a stable key, not a component: the mapping from
 * key to a Lucide icon lives in the HomeScreen component, keeping this module pure (same split as the admin
 * `navItems.ts`, whose icon keys resolve in the SideNav).
 */
export interface HomeSection {
  /** Stable key; also the icon-map key and React list key. */
  readonly key: string;
  /** Short area name, e.g. "Parties". */
  readonly label: string;
  /** One plain-language line on what the reader finds there. */
  readonly description: string;
  /** Icon key resolved in the component. */
  readonly icon: string;
  /** Present iff `status === "live"`; the route the card links to. */
  readonly href?: string;
  readonly status: SectionStatus;
}

/**
 * A headline count shown in the "What we track" strip. `value` is a plain number from the published
 * projection; the component formats it. These are public-record facts (party counts), not personal data,
 * so they carry no PII (data-map.json is unaffected).
 */
export interface HomeStat {
  /** Stable key / React list key. */
  readonly key: string;
  /** Short label, e.g. "Registered parties". */
  readonly label: string;
  readonly value: number;
}

/**
 * Where the figures on this projection come from right now. `"sample"` means they are read from the fixture
 * stand-in (Supabase has no public content projection yet), so the screen labels them as sample data and no
 * one mistakes them for live figures. `"live"` means they come from a real Supabase published projection; the
 * label drops automatically. This flips in one place (getHomeSummary) when the published readers land.
 */
export type HomeDataSource = "sample" | "live";

/** The whole published projection the Home screen renders. */
export interface HomeSummary {
  readonly sections: readonly HomeSection[];
  readonly stats: readonly HomeStat[];
  /** Provenance of the figures, so the screen can flag sample data. */
  readonly dataSource: HomeDataSource;
}
