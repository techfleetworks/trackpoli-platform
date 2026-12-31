import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PoliticianProfile } from "./PoliticianProfile";
import { getPublishedPolitician } from "@/services/politicians/publicProfile";
import type { PublicPolitician } from "@/services/politicians/publicProfileTypes";

const amara = getPublishedPolitician("amara-okonkwo") as PublicPolitician;
const bello = getPublishedPolitician("bello-danjuma") as PublicPolitician;

describe("PoliticianProfile", () => {
  it("renders the name as the single h1 and the office/party in the hero", () => {
    render(<PoliticianProfile politician={amara} />);
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent("Amara Okonkwo");
    expect(screen.getByText(/Labour Party · Anambra Central/)).toBeInTheDocument();
  });

  it("shows each section as a heading, so screen-reader heading nav lists them", () => {
    render(<PoliticianProfile politician={amara} />);
    for (const title of ["About", "Promises", "Where they stand", "Political timeline", "Ways to reach them", "Sources & how we check"]) {
      expect(screen.getByRole("heading", { level: 2, name: new RegExp(title) })).toBeInTheDocument();
    }
  });

  it("spells out the promise outcome in words (never colour alone)", () => {
    render(<PoliticianProfile politician={amara} />);
    expect(screen.getByText("Kept")).toBeInTheDocument();
    expect(screen.getByText("In progress")).toBeInTheDocument();
    expect(screen.getByText("Stalled")).toBeInTheDocument();
  });

  it("renders every source as a safe external link that announces a new tab", () => {
    render(<PoliticianProfile politician={amara} />);
    const links = screen.getAllByRole("link", { name: /opens in a new tab/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link.getAttribute("href")).toMatch(/^https?:\/\//);
    }
  });

  it("surfaces a worth-checking timeline item calmly, with its marker in text", () => {
    render(<PoliticianProfile politician={bello} />);
    expect(screen.getByText("Worth checking")).toBeInTheDocument();
    expect(screen.getByText(/election petition was filed and later dismissed/i)).toBeInTheDocument();
  });

  it("offers Read more only when there is a longer bio", () => {
    const { unmount } = render(<PoliticianProfile politician={amara} />);
    expect(screen.getByText("Read more")).toBeInTheDocument();
    unmount();
    render(<PoliticianProfile politician={bello} />); // bello has no bioFull
    expect(screen.queryByText("Read more")).not.toBeInTheDocument();
  });

  it("renders an empty-state line for a section with no items", () => {
    const sparse: PublicPolitician = { ...amara, positions: [], channels: [] };
    render(<PoliticianProfile politician={sparse} />);
    expect(screen.getByText("No published positions yet.")).toBeInTheDocument();
    expect(screen.getByText("No official channels published yet.")).toBeInTheDocument();
  });

  it("links the back control to the directory", () => {
    render(<PoliticianProfile politician={amara} />);
    expect(screen.getByRole("link", { name: /Back to representatives/i })).toHaveAttribute(
      "href",
      "/app/politicians",
    );
  });
});
