import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { ProfileEditor } from "./ProfileEditor";
import { PROFILE_EDITOR, PROFILE_FIELDS } from "./profileEditorMessages";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

const BASE: PoliticianRecord = {
  slug: "amara-okonkwo",
  fullName: "Amara Okonkwo",
  pronoun: "she_her",
  office: "Senator, Anambra Central",
  level: "federal",
  constituency: "Anambra Central",
  state: "Anambra",
  partyAbbreviation: "APC",
  partyName: "All Progressives Congress",
  status: "published",
  verified: true,
  lastCheckedAt: "2026-11-01",
  publishedAt: "2026-11-02",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
};

function renderEditor(overrides: Partial<PoliticianRecord> = {}) {
  return render(<ProfileEditor record={{ ...BASE, ...overrides }} />);
}

describe("ProfileEditor", () => {
  it("renders each identity field seeded from the record, with visible labels", () => {
    renderEditor();
    expect((screen.getByLabelText(PROFILE_FIELDS.fullName.label) as HTMLInputElement).value).toBe("Amara Okonkwo");
    expect((screen.getByLabelText(PROFILE_FIELDS.office.label) as HTMLInputElement).value).toBe(
      "Senator, Anambra Central",
    );
    expect(screen.getByLabelText(PROFILE_FIELDS.shortBio.label)).toBeInTheDocument();
    expect(screen.getByText(PROFILE_EDITOR.pronoun.hint)).toBeInTheDocument();
  });

  it("shows the LGA field only for an LGA-level record", () => {
    const { unmount } = renderEditor();
    expect(screen.queryByLabelText(PROFILE_FIELDS.lga.label)).not.toBeInTheDocument();
    unmount();
    renderEditor({ level: "lga", lga: "Nsukka" });
    expect((screen.getByLabelText(PROFILE_FIELDS.lga.label) as HTMLInputElement).value).toBe("Nsukka");
  });

  it("blocks save and shows a required error when an identity field is cleared", async () => {
    renderEditor();
    fireEvent.change(screen.getByLabelText(PROFILE_FIELDS.office.label), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: PROFILE_EDITOR.save }));
    expect(await screen.findByText(PROFILE_EDITOR.errorRequired)).toBeInTheDocument();
    expect(screen.queryByText(PROFILE_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("marking the bio unavailable disables its input and clears the not-ready warning", () => {
    renderEditor();
    // Blank bio, not marked → not-ready hint is shown.
    expect(screen.getByText(PROFILE_EDITOR.notReadyHint)).toBeInTheDocument();
    const toggle = screen.getByRole("switch", { name: new RegExp(PROFILE_EDITOR.markUnavailable.label) });
    fireEvent.click(toggle);
    expect(screen.getByLabelText(PROFILE_FIELDS.shortBio.label)).toBeDisabled();
    expect(screen.queryByText(PROFILE_EDITOR.notReadyHint)).not.toBeInTheDocument();
  });

  it("a clean save reports the honest not-saved-yet notice, never a fake success", async () => {
    renderEditor();
    // Fill the bio so there is no not-ready warning, then save.
    fireEvent.change(screen.getByLabelText(PROFILE_FIELDS.shortBio.label), {
      target: { value: "Two-term senator for Anambra Central." },
    });
    fireEvent.click(screen.getByRole("button", { name: PROFILE_EDITOR.save }));
    expect(await screen.findByText(PROFILE_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
    expect(screen.getByText(PROFILE_EDITOR.pendingWritePath.body)).toBeInTheDocument();
  });

  it("shows the AI-populated badge only when the record was AI-populated", () => {
    const { unmount } = renderEditor({ aiPopulated: false });
    expect(screen.queryByText(PROFILE_EDITOR.aiPopulatedBadge)).not.toBeInTheDocument();
    unmount();
    renderEditor({ aiPopulated: true });
    expect(screen.getByText(PROFILE_EDITOR.aiPopulatedBadge)).toBeInTheDocument();
    expect(screen.getByText(PROFILE_EDITOR.aiPopulatedNote)).toBeInTheDocument();
  });
});
