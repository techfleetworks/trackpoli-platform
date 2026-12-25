import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PromisesEditor } from "./PromisesEditor";
import { PROMISES_EDITOR, PUBLISH_BLOCKER_COPY } from "./promisesEditorMessages";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

const RECORD: PoliticianRecord = {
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
  status: "draft",
  verified: false,
  sourceCount: 0,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
};

function renderEditor() {
  return render(<PromisesEditor record={RECORD} />);
}

describe("PromisesEditor", () => {
  it("starts empty with an add control", () => {
    renderEditor();
    expect(screen.getByText(PROMISES_EDITOR.empty)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise })).toBeInTheDocument();
  });

  it("adds and removes a promise row", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    expect(screen.getByLabelText(PROMISES_EDITOR.fields.text.label)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.remove }));
    expect(screen.getByText(PROMISES_EDITOR.empty)).toBeInTheDocument();
  });

  it("shows the publish blockers for a fresh, empty row and clears them as it is completed", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    // A fresh row has no text and no source → blocked.
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-text"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-source"])).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.text.label), {
      target: { value: "Build 40km of rural roads." },
    });
    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.sourceUrl.label), {
      target: { value: "https://example.org/roads" },
    });
    // Source present but undated → now blocked only on the date.
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["source-undated"])).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.sourceDate.label), {
      target: { value: "2023-05-02" },
    });
    expect(screen.getByText(PROMISES_EDITOR.publishable)).toBeInTheDocument();
  });

  it("marking a row unavailable reports the single unavailable reason and disables its text", () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    fireEvent.click(screen.getByRole("switch", { name: new RegExp(PROMISES_EDITOR.markUnavailable.label) }));
    expect(screen.getByText(PUBLISH_BLOCKER_COPY.unavailable)).toBeInTheDocument();
    expect(screen.getByLabelText(PROMISES_EDITOR.fields.text.label)).toBeDisabled();
  });

  it("blocks save with a required error when a row has no text", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.save }));
    expect(await screen.findByText(PROMISES_EDITOR.requiredText)).toBeInTheDocument();
    expect(screen.queryByText(PROMISES_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("a clean save reports the honest not-saved-yet notice", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.text.label), {
      target: { value: "Build 40km of rural roads." },
    });
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.save }));
    expect(await screen.findByText(PROMISES_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
  });

  it("flags a malformed source URL on save", async () => {
    renderEditor();
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.addPromise }));
    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.text.label), {
      target: { value: "A promise." },
    });
    fireEvent.change(screen.getByLabelText(PROMISES_EDITOR.fields.sourceUrl.label), {
      target: { value: "not-a-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.save }));
    expect(await screen.findByText(PROMISES_EDITOR.badUrl)).toBeInTheDocument();
  });
});
