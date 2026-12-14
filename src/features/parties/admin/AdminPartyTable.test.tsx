import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "@/services/parties/admin-parties.fixtures";
import { toAdminPartyRow } from "@/services/parties/partyProjection";
import { AdminPartyTable } from "./AdminPartyTable";

const apc = toAdminPartyRow(ADMIN_PARTY_FIXTURES.find((p) => p.slug === "apc")!);

describe("AdminPartyTable", () => {
  it("links the party to its edit route (basePath-relative)", () => {
    render(<AdminPartyTable parties={[apc]} />);
    const link = screen.getByRole("link", { name: "All Progressives Congress" });
    expect(link).toHaveAttribute("href", "/parties/apc/edit");
  });

  it("shows the derived registration and source status chips", () => {
    render(<AdminPartyTable parties={[apc]} />);
    expect(screen.getByText("Registered")).toBeInTheDocument();
    expect(screen.getByText("Official")).toBeInTheDocument();
  });

  it("exposes data completeness as an accessible meter", () => {
    render(<AdminPartyTable parties={[apc]} />);
    const meter = screen.getByRole("meter");
    expect(meter).toHaveAttribute("aria-valuenow");
    expect(Number(meter.getAttribute("aria-valuenow"))).toBeGreaterThan(0);
  });

  it("gives every row an actions menu labelled by the party", () => {
    render(<AdminPartyTable parties={[apc]} />);
    expect(screen.getByRole("button", { name: "Actions for All Progressives Congress" })).toBeInTheDocument();
  });
});
