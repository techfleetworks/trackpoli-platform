import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

import { ProfileEditor } from "./ProfileEditor";
import { PROFILE_EDITOR, PROFILE_FIELDS } from "./profileEditorMessages";
import { saveProfileDraft } from "@/services/politicians/profileEditor";
import { ERROR_SENTENCES } from "./recordErrorMessages";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

// Keep the real seam for every test, but allow one test to force the version_conflict arm the component
// could not otherwise reach (the component sends only the version it read, so a real conflict needs a
// differing latest version the fixture world never has).
vi.mock("@/services/politicians/profileEditor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/politicians/profileEditor")>();
  return { ...actual, saveProfileDraft: vi.fn(actual.saveProfileDraft) };
});

const BASE: PoliticianRecord = {
  slug: "amara-okonkwo",
  version: 1,
  fullName: "Amara Okonkwo",
  pronoun: "she_her",
  office: "Senator, Anambra Central",
  level: "federal",
  constituency: "Anambra Central",
  state: "Anambra",
  partyAbbreviation: "APC",
  partyName: "All Progressives Congress",
  status: "published",
  verifiedAt: "2026-12-01T00:00:00Z",
  lastCheckedAt: "2026-11-01",
  publishedAt: "2026-11-02",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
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

  it("maps a fixed §8.4 error code to its sentence, never showing the raw code", async () => {
    vi.mocked(saveProfileDraft).mockResolvedValueOnce({ status: "error", code: "not_authorised" });
    renderEditor();
    fireEvent.change(screen.getByLabelText(PROFILE_FIELDS.shortBio.label), {
      target: { value: "Two-term senator for Anambra Central." },
    });
    fireEvent.click(screen.getByRole("button", { name: PROFILE_EDITOR.save }));
    expect(await screen.findByText(ERROR_SENTENCES.not_authorised)).toBeInTheDocument();
    // The raw code must never reach the screen.
    expect(screen.queryByText("not_authorised")).not.toBeInTheDocument();
    expect(screen.queryByText(PROFILE_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("surfaces the version-conflict notice when another editor changed the record first", async () => {
    vi.mocked(saveProfileDraft).mockResolvedValueOnce({
      status: "version_conflict",
      baseVersion: 1,
      latestVersion: 2,
    });
    renderEditor();
    fireEvent.change(screen.getByLabelText(PROFILE_FIELDS.shortBio.label), {
      target: { value: "Two-term senator for Anambra Central." },
    });
    fireEvent.click(screen.getByRole("button", { name: PROFILE_EDITOR.save }));
    expect(await screen.findByText(PROFILE_EDITOR.versionConflict.heading)).toBeInTheDocument();
    expect(screen.getByText(PROFILE_EDITOR.versionConflict.body)).toBeInTheDocument();
    // It is NOT reported as a fake success.
    expect(screen.queryByText(PROFILE_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("shows the AI-populated badge only for an AI origin, not for admin or imported", () => {
    const { unmount } = renderEditor({ origin: "admin" });
    expect(screen.queryByText(PROFILE_EDITOR.aiPopulatedBadge)).not.toBeInTheDocument();
    unmount();
    // An imported record is not AI-populated — the badge must read origin === "ai", not "not admin".
    const imported = renderEditor({ origin: "imported" });
    expect(screen.queryByText(PROFILE_EDITOR.aiPopulatedBadge)).not.toBeInTheDocument();
    imported.unmount();
    renderEditor({ origin: "ai" });
    expect(screen.getByText(PROFILE_EDITOR.aiPopulatedBadge)).toBeInTheDocument();
    expect(screen.getByText(PROFILE_EDITOR.aiPopulatedNote)).toBeInTheDocument();
  });
});
