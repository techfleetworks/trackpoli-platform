import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PoliticiansList } from "./PoliticiansList";
import { POLITICIAN_FIXTURES } from "@/services/politicians/politicians.fixtures";

function searchFor(text: string) {
  fireEvent.change(screen.getByLabelText(/Search politicians/i), { target: { value: text } });
}

function dataRows() {
  // Every <tr> except the header row in <thead>.
  const rows = screen.getAllByRole("row");
  return rows.filter((r) => within(r).queryAllByRole("columnheader").length === 0);
}

describe("PoliticiansList", () => {
  it("has one h1 and a row for every politician on first render (happy path)", () => {
    render(<PoliticiansList />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(dataRows()).toHaveLength(POLITICIAN_FIXTURES.length);
  });

  it("reports the result count out of the total", () => {
    render(<PoliticiansList />);
    expect(
      screen.getByText(`Showing ${POLITICIAN_FIXTURES.length} of ${POLITICIAN_FIXTURES.length}`),
    ).toBeInTheDocument();
  });

  it("filters the list live as the user types, and shows an empty state with no matches", () => {
    render(<PoliticiansList />);
    searchFor("okonkwo");
    expect(dataRows()).toHaveLength(1);
    expect(screen.getByText("Amara Okonkwo")).toBeInTheDocument();

    searchFor("no-such-politician");
    expect(screen.queryAllByRole("row")).toHaveLength(0); // table gone entirely
    expect(screen.getByText(/No politicians match/i)).toBeInTheDocument();
  });

  it("filters by status via the quick-filter tabs, which carry per-status counts", () => {
    render(<PoliticiansList />);
    const publishedCount = POLITICIAN_FIXTURES.filter((p) => p.status === "published").length;
    const publishedTab = screen.getByRole("button", { name: /Published/i });
    expect(publishedTab).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(publishedTab);
    expect(publishedTab).toHaveAttribute("aria-pressed", "true");
    expect(dataRows()).toHaveLength(publishedCount);
  });

  it("offers a Clear filters action in the empty state, which restores the full list", () => {
    render(<PoliticiansList />);
    searchFor("zzz-no-match");
    const clear = screen.getByRole("button", { name: /Clear filters/i });
    fireEvent.click(clear);
    expect(dataRows()).toHaveLength(POLITICIAN_FIXTURES.length);
  });

  it("surfaces trust signals as readable text: no-sources, AI-populated, and an unavailable last-checked", () => {
    render(<PoliticiansList />);
    // usman-garba has zero sources; ngozi-ibekwe has no last-checked date; several are AI-populated.
    expect(screen.getAllByText(/No sources/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/AI-populated/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Unavailable/i).length).toBeGreaterThan(0);
  });
});
