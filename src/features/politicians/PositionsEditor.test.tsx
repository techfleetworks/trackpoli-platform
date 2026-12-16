import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PositionsEditor } from "./PositionsEditor";
import { POSITIONS_EDITOR, PUBLISH_BLOCKER_COPY } from "./positionsEditorMessages";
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
  return render(<PositionsEditor record={RECORD} />);
}

function addPosition() {
  fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.addPosition }));
}

describe("PositionsEditor", () => {
  it("starts empty with an add control", () => {
    renderEditor();
    expect(screen.getByText(POSITIONS_EDITOR.empty)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: POSITIONS_EDITOR.addPosition })).toBeInTheDocument();
  });

  it("adds a position that comes with one empty quote, and removes the position", () => {
    renderEditor();
    addPosition();
    expect(screen.getByLabelText(POSITIONS_EDITOR.fields.issue.label)).toBeInTheDocument();
    // A fresh position carries one quote row.
    expect(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.removePosition }));
    expect(screen.getByText(POSITIONS_EDITOR.empty)).toBeInTheDocument();
  });

  it("adds and removes a nested quote within a position", () => {
    renderEditor();
    addPosition();
    expect(screen.getAllByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.quotes.add }));
    expect(screen.getAllByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label)).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: POSITIONS_EDITOR.quotes.remove })[0]);
    expect(screen.getAllByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label)).toHaveLength(1);
  });

  it("shows the publish blockers for a fresh row and clears them as it is completed", () => {
    renderEditor();
    addPosition();
    // Fresh: no issue, no stance, and the lone quote has no dated source → three blockers.
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-issue"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-stance"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-sourced-quote"])).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.issue.label), {
      target: { value: "Healthcare funding" },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.stancePlain.label), {
      target: { value: "Supports free primary healthcare." },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.sourceUrl.label), {
      target: { value: "https://example.org/speech" },
    });
    // Sourced but undated → still blocked on the dated-source rule.
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-sourced-quote"])).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.date.label), {
      target: { value: "2023-02-10" },
    });
    expect(screen.getByText(POSITIONS_EDITOR.publishable)).toBeInTheDocument();
  });

  it("marking 'no verified position yet' reports the single reason and disables the stance", () => {
    renderEditor();
    addPosition();
    fireEvent.click(screen.getByRole("switch", { name: new RegExp(POSITIONS_EDITOR.noVerifiedPosition.label) }));
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-verified-position"])).toBeInTheDocument();
    expect(screen.getByLabelText(POSITIONS_EDITOR.fields.stancePlain.label)).toBeDisabled();
  });

  it("a fresh row toggled 'no verified position yet' saves cleanly — no required error on its disabled quote", async () => {
    // Regression: the seeded empty quote is disabled when withheld and must not block the save.
    renderEditor();
    addPosition();
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.issue.label), {
      target: { value: "Healthcare funding" },
    });
    fireEvent.click(screen.getByRole("switch", { name: new RegExp(POSITIONS_EDITOR.noVerifiedPosition.label) }));
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.save }));
    expect(await screen.findByText(POSITIONS_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
    expect(screen.queryByText(POSITIONS_EDITOR.quotes.requiredQuote)).not.toBeInTheDocument();
  });

  it("blocks save with a required error when the issue is missing", async () => {
    renderEditor();
    addPosition();
    // Fill the quote text so only the issue is missing.
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label), {
      target: { value: "A quote." },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.stancePlain.label), {
      target: { value: "A stance." },
    });
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.save }));
    expect(await screen.findByText(POSITIONS_EDITOR.requiredIssue)).toBeInTheDocument();
    expect(screen.queryByText(POSITIONS_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("a clean save reports the honest not-saved-yet notice", async () => {
    renderEditor();
    addPosition();
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.issue.label), {
      target: { value: "Healthcare funding" },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.stancePlain.label), {
      target: { value: "Supports free primary healthcare." },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label), {
      target: { value: "I will make primary healthcare free." },
    });
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.save }));
    expect(await screen.findByText(POSITIONS_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
  });

  it("flags a malformed quote source URL on save", async () => {
    renderEditor();
    addPosition();
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.issue.label), {
      target: { value: "Healthcare funding" },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.fields.stancePlain.label), {
      target: { value: "A stance." },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.quote.label), {
      target: { value: "A quote." },
    });
    fireEvent.change(screen.getByLabelText(POSITIONS_EDITOR.quotes.fields.sourceUrl.label), {
      target: { value: "not-a-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: POSITIONS_EDITOR.save }));
    expect(await screen.findByText(POSITIONS_EDITOR.quotes.badUrl)).toBeInTheDocument();
  });
});
