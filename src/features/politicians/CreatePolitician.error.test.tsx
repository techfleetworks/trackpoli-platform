import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

import { CREATE_POLITICIAN } from "./createPoliticianMessages";
import { ERROR_SENTENCES } from "./recordErrorMessages";

// F1 (arch review): the write seam gained an `error` arm and the form a try/catch/finally, so a Phase-2
// write failure surfaces and never hangs the form on "Checking…". Mock the seam to fail and prove the form
// shows the error and re-enables the submit button. A separate file so the real-flow tests keep the real seam.
// G6 roll-out (ADR-0071 pattern): the error arm now carries a closed §8.4 code the form maps to the shared
// sentence — the browser sees the sentence, never a raw code.
vi.mock("@/services/politicians/createPolitician", () => ({
  createPoliticianDraft: vi.fn(async () => ({ status: "error", code: "not_authorised" })),
}));

const { CreatePolitician } = await import("./CreatePolitician");

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

describe("CreatePolitician — write-path failure (F1)", () => {
  it("surfaces an error and re-enables submit when the seam returns an error", async () => {
    render(<CreatePolitician />);
    fill(CREATE_POLITICIAN.fields.fullName.label, "Tobias Mensah");
    fill(CREATE_POLITICIAN.fields.office.label, "Commissioner for Works, Kano");
    fill(CREATE_POLITICIAN.fields.constituency.label, "Kano");
    fill(CREATE_POLITICIAN.fields.state.label, "Kano");
    fill(CREATE_POLITICIAN.fields.primarySource.label, "https://example.org/profile");

    const button = screen.getByRole("button", { name: CREATE_POLITICIAN.submit });
    fireEvent.click(button);

    // The §8.4 code is mapped to the shared plain-language sentence — never shown raw.
    expect(await screen.findByText(ERROR_SENTENCES.not_authorised)).toBeInTheDocument();
    expect(screen.queryByText(/not_authorised/)).not.toBeInTheDocument();
    // The button is back to its idle label and enabled — never stuck on "Checking…".
    expect(screen.getByRole("button", { name: CREATE_POLITICIAN.submit })).not.toBeDisabled();
  });
});
