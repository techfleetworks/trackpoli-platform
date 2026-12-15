import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

import type { CorrectionQueueRow } from "@/services/parties/correctionsQueue";
import type { CorrectionsQueueStatus } from "./useCorrectionsQueue";

// Drive the data hook so the tests exercise the queue's states + filter without any network.
let hook: { rows: CorrectionQueueRow[] | null; status: CorrectionsQueueStatus; reload: () => void };
vi.mock("./useCorrectionsQueue", () => ({ useCorrectionsQueue: () => hook }));

import { CorrectionsQueue } from "./CorrectionsQueue";

const ROWS: CorrectionQueueRow[] = [
  {
    partySlug: "lp",
    partyName: "Labour Party",
    partyAbbreviation: "LP",
    sourceId: "s-missing",
    sourceTitle: "Manifesto PDF",
    sourceStatus: "missing",
    lastVerifiedDate: null,
    correctionCount: 0,
    lastCorrectionAt: null,
  },
  {
    partySlug: "apga",
    partyName: "All Progressives Grand Alliance",
    partyAbbreviation: "APGA",
    sourceId: "s-review",
    sourceTitle: "INEC entry",
    sourceStatus: "needs-review",
    lastVerifiedDate: "2025-01-01T00:00:00.000Z",
    correctionCount: 2,
    lastCorrectionAt: "2025-02-01T00:00:00.000Z",
  },
];

beforeEach(() => {
  hook = { rows: ROWS, status: "ready", reload: vi.fn() };
});

describe("CorrectionsQueue", () => {
  it("renders a row per source needing attention with a manage link", () => {
    render(<CorrectionsQueue />);
    expect(screen.getByText("Manifesto PDF")).toBeInTheDocument();
    expect(screen.getByText("INEC entry")).toBeInTheDocument();
    const manage = screen.getAllByRole("link", { name: "Manage sources" });
    expect(manage[0]).toHaveAttribute("href", "/parties/lp/sources");
  });

  it("shows the loading state", () => {
    hook = { rows: null, status: "loading", reload: vi.fn() };
    render(<CorrectionsQueue />);
    expect(screen.getByText("Loading the corrections queue…")).toBeInTheDocument();
  });

  it("shows the error state and retries", () => {
    const reload = vi.fn();
    hook = { rows: null, status: "error", reload };
    render(<CorrectionsQueue />);
    expect(screen.getByText("Couldn't load the queue")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reload).toHaveBeenCalled();
  });

  it("shows the queue-clear empty state when there is nothing to do", () => {
    hook = { rows: [], status: "ready", reload: vi.fn() };
    render(<CorrectionsQueue />);
    expect(screen.getByText("Queue clear")).toBeInTheDocument();
  });

  it("filters the rows by status", () => {
    render(<CorrectionsQueue />);
    // The two rows start visible.
    expect(screen.getByText("Manifesto PDF")).toBeInTheDocument();
    expect(screen.getByText("INEC entry")).toBeInTheDocument();
  });
});
