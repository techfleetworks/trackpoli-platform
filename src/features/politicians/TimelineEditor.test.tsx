import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { TimelineEditor } from "./TimelineEditor";
import { TIMELINE_EDITOR, PUBLISH_BLOCKER_COPY } from "./timelineEditorMessages";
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
  return render(<TimelineEditor record={RECORD} />);
}

function addEvent() {
  fireEvent.click(screen.getByRole("button", { name: TIMELINE_EDITOR.addEvent }));
}

describe("TimelineEditor", () => {
  it("starts empty with an add control", () => {
    renderEditor();
    expect(screen.getByText(TIMELINE_EDITOR.empty)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: TIMELINE_EDITOR.addEvent })).toBeInTheDocument();
  });

  it("adds and removes a timeline event", () => {
    renderEditor();
    addEvent();
    expect(screen.getByLabelText(TIMELINE_EDITOR.fields.event.label)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: TIMELINE_EDITOR.remove }));
    expect(screen.getByText(TIMELINE_EDITOR.empty)).toBeInTheDocument();
  });

  it("shows the publish blockers for a fresh event and clears them as it is completed", () => {
    renderEditor();
    addEvent();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-when"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-event"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-source"])).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.whenLabel.label), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.event.label), {
      target: { value: "Won the gubernatorial election." },
    });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.sourceUrl.label), {
      target: { value: "https://example.org/result" },
    });
    // Source present but undated → now blocked only on the source date.
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["source-undated"])).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.sourceDate.label), {
      target: { value: "2019-03-10" },
    });
    expect(screen.getByText(TIMELINE_EDITOR.publishable)).toBeInTheDocument();
  });

  it("a 'worth checking' flag does NOT block publishing — the event stays publishable", () => {
    renderEditor();
    addEvent();
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.whenLabel.label), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.event.label), {
      target: { value: "Won the election." },
    });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.sourceUrl.label), {
      target: { value: "https://example.org/result" },
    });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.sourceDate.label), {
      target: { value: "2019-03-10" },
    });
    expect(screen.getByText(TIMELINE_EDITOR.publishable)).toBeInTheDocument();
    // Flagging worth-checking must NOT make it unpublishable (reader flag, not an admin to-do).
    fireEvent.click(screen.getByRole("switch", { name: new RegExp(TIMELINE_EDITOR.worthChecking.label) }));
    expect(screen.getByText(TIMELINE_EDITOR.publishable)).toBeInTheDocument();
  });

  it("blocks save with required errors when the when and event are missing", async () => {
    renderEditor();
    addEvent();
    fireEvent.click(screen.getByRole("button", { name: TIMELINE_EDITOR.save }));
    expect(await screen.findByText(TIMELINE_EDITOR.requiredWhen)).toBeInTheDocument();
    expect(screen.getByText(TIMELINE_EDITOR.requiredEvent)).toBeInTheDocument();
    expect(screen.queryByText(TIMELINE_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("a clean save reports the honest not-saved-yet notice", async () => {
    renderEditor();
    addEvent();
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.whenLabel.label), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.event.label), {
      target: { value: "Won the election." },
    });
    fireEvent.click(screen.getByRole("button", { name: TIMELINE_EDITOR.save }));
    expect(await screen.findByText(TIMELINE_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
  });

  it("flags a malformed source URL on save", async () => {
    renderEditor();
    addEvent();
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.whenLabel.label), { target: { value: "2019" } });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.event.label), { target: { value: "An event." } });
    fireEvent.change(screen.getByLabelText(TIMELINE_EDITOR.fields.sourceUrl.label), {
      target: { value: "not-a-url" },
    });
    fireEvent.click(screen.getByRole("button", { name: TIMELINE_EDITOR.save }));
    expect(await screen.findByText(TIMELINE_EDITOR.badUrl)).toBeInTheDocument();
  });
});
