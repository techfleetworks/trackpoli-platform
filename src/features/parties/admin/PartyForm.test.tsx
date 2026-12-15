import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";

// The form navigates on success and shows a snackbar; mock both so the test asserts the branching without a
// router or a toast viewport. Validation runs for real through the shared schema (`savePartyDraft`).
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const show = vi.fn();
vi.mock("@/components/ui/snackbar", () => ({ useSnackbar: () => ({ show }) }));

import { PartyForm } from "./PartyForm";
import { emptyPartyFormValues } from "@/services/parties/partyFormValues";

beforeEach(() => {
  push.mockReset();
  show.mockReset();
});

describe("PartyForm", () => {
  it("renders the eight sections and is honest about the draft seam", () => {
    render(<PartyForm mode="create" initialValues={emptyPartyFormValues()} />);
    expect(screen.getByRole("heading", { name: "Identity" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sources" })).toBeInTheDocument();
    expect(screen.getByText(/Party self-described/)).toBeInTheDocument();
    expect(screen.getByText(/does not persist yet/)).toBeInTheDocument();
  });

  it("blocks submission and reports when required fields are empty", async () => {
    render(<PartyForm mode="create" initialValues={emptyPartyFormValues()} />);
    fireEvent.click(screen.getByRole("button", { name: "Save party" }));
    await waitFor(() => expect(show).toHaveBeenCalled());
    expect(push).not.toHaveBeenCalled();
  });

  it("saves and navigates to the list when the required fields are valid", async () => {
    render(<PartyForm mode="create" initialValues={emptyPartyFormValues()} />);
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "New Party" } });
    fireEvent.change(screen.getByLabelText("Common name"), { target: { value: "New Party" } });
    fireEvent.change(screen.getByLabelText("Abbreviation"), { target: { value: "NP" } });
    fireEvent.click(screen.getByRole("button", { name: "Save party" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/parties"));
    expect(show).toHaveBeenCalled();
  });
});
