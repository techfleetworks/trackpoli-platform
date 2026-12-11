import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PoliticianDetail } from "./PoliticianDetail";
import { getPoliticianBySlug } from "@/services/politicians/listPoliticians";
import { POLITICIAN_DETAIL } from "./politicianDetailMessages";

// A clean, published record (nothing needs attention) and a problem draft (missing fields + unverified +
// no last-checked date). Non-null asserted: the suite fails loudly if a fixture slug ever changes.
const clean = getPoliticianBySlug("amara-okonkwo")!;
const draft = getPoliticianBySlug("ngozi-ibekwe")!;

describe("PoliticianDetail (shell)", () => {
  it("renders the name as the single h1, the status, and a back link to the list (happy path)", () => {
    render(<PoliticianDetail record={clean} />);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Amara Okonkwo");
    expect(screen.getByText("Published", { selector: "[data-slot='record-status-tag']" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to politicians/i })).toHaveAttribute(
      "href",
      "/politicians",
    );
  });

  it("exposes the three primary tabs with the tablist/keyboard contract", () => {
    render(<PoliticianDetail record={clean} />);
    const tablist = screen.getByRole("tablist", { name: /Record sections/i });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      POLITICIAN_DETAIL.tabs.overview,
      POLITICIAN_DETAIL.tabs.identity,
      POLITICIAN_DETAIL.tabs.record,
    ]);
  });

  it("shows 'nothing needs attention' for a clean record", () => {
    render(<PoliticianDetail record={clean} />);
    expect(screen.getByText(POLITICIAN_DETAIL.overview.nothingToAttend)).toBeInTheDocument();
  });

  it("derives the needs-attention items for a problem draft (missing fields + unverified)", () => {
    render(<PoliticianDetail record={draft} />);
    expect(screen.getByText(/Missing required fields: short_bio, photo/i)).toBeInTheDocument();
    expect(screen.getByText(POLITICIAN_DETAIL.overview.attention.unverified)).toBeInTheDocument();
  });

  it("shows 'Unavailable', never a blank, when there is no last-checked date", () => {
    render(<PoliticianDetail record={draft} />);
    expect(screen.getByText(/Last checked:\s*Unavailable/i)).toBeInTheDocument();
  });

  it("renders the reader-flags note separately from the needs-attention tasks", () => {
    render(<PoliticianDetail record={clean} />);
    expect(
      screen.getByRole("heading", { level: 2, name: POLITICIAN_DETAIL.overview.readerFlagsHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(/published for readers, not a task/i)).toBeInTheDocument();
  });

  it("lists every section as an honest 'not yet available' placeholder (no fake controls)", () => {
    render(<PoliticianDetail record={clean} />);
    // Six section cards on the Overview, each carrying the not-yet-available line.
    expect(screen.getAllByText(POLITICIAN_DETAIL.sectionNotYetAvailable).length).toBeGreaterThanOrEqual(6);
    // The shell promises no action it cannot perform: no edit/save buttons exist yet.
    expect(screen.queryByRole("button", { name: /edit|save|publish/i })).not.toBeInTheDocument();
  });

  it("reveals the Identity & career sub-tabs when that primary tab is selected", () => {
    render(<PoliticianDetail record={clean} />);
    // Radix unmounts inactive panels, so the sub-tabs are absent until the tab is activated.
    expect(screen.queryByRole("tab", { name: "Timeline" })).not.toBeInTheDocument();
    const identityTab = screen.getByRole("tab", { name: POLITICIAN_DETAIL.tabs.identity });
    // Radix Tabs (automatic activation) selects on pointer-down / focus, not a bare click event in jsdom.
    fireEvent.mouseDown(identityTab);
    fireEvent.focus(identityTab);
    fireEvent.click(identityTab);
    const subtabs = screen.getByRole("tablist", { name: POLITICIAN_DETAIL.tabs.identity });
    expect(within(subtabs).getAllByRole("tab").map((t) => t.textContent)).toEqual([
      "Profile",
      "Timeline",
      "Channels",
    ]);
  });
});
