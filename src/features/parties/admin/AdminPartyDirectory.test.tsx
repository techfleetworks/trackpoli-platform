import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

import { ADMIN_PARTY_FIXTURES } from "@/services/parties/admin-parties.fixtures";
import { toAdminPartyRow } from "@/services/parties/partyProjection";
import type { AdminPartiesStatus } from "./useAdminParties";
import type { AdminPartyRow } from "@/services/parties/adminPartyTypes";

// Drive the data hook so the tests exercise the directory's states + client filtering without any network.
let hook: { parties: AdminPartyRow[] | null; status: AdminPartiesStatus; reload: () => void };
vi.mock("./useAdminParties", () => ({ useAdminParties: () => hook }));

import { AdminPartyDirectory } from "./AdminPartyDirectory";

const ROWS = ADMIN_PARTY_FIXTURES.map(toAdminPartyRow);

beforeEach(() => {
  hook = { parties: ROWS, status: "ready", reload: vi.fn() };
});

describe("AdminPartyDirectory", () => {
  it("renders the party rows when ready", () => {
    render(<AdminPartyDirectory />);
    expect(screen.getByRole("link", { name: "All Progressives Congress" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Labour Party" })).toBeInTheDocument();
  });

  it("shows the loading state", () => {
    hook = { parties: null, status: "loading", reload: vi.fn() };
    render(<AdminPartyDirectory />);
    expect(screen.getByText("Loading parties…")).toBeInTheDocument();
  });

  it("shows the error state and retries", () => {
    const reload = vi.fn();
    hook = { parties: null, status: "error", reload };
    render(<AdminPartyDirectory />);
    expect(screen.getByText("Couldn't load parties")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalled();
  });

  it("filters by live search", () => {
    render(<AdminPartyDirectory />);
    fireEvent.change(screen.getByLabelText("Search parties"), { target: { value: "labour" } });
    expect(screen.getByRole("link", { name: "Labour Party" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "All Progressives Congress" })).not.toBeInTheDocument();
  });

  it("shows a no-results state that clears the filters", () => {
    render(<AdminPartyDirectory />);
    fireEvent.change(screen.getByLabelText("Search parties"), { target: { value: "zzzzz" } });
    expect(screen.getByText("No parties match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("link", { name: "All Progressives Congress" })).toBeInTheDocument();
  });
});
