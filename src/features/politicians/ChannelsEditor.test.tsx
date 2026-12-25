import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { ChannelsEditor } from "./ChannelsEditor";
import { CHANNELS_EDITOR, PUBLISH_BLOCKER_COPY } from "./channelsEditorMessages";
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
  return render(<ChannelsEditor record={RECORD} />);
}

function addChannel() {
  fireEvent.click(screen.getByRole("button", { name: CHANNELS_EDITOR.addChannel }));
}

describe("ChannelsEditor", () => {
  it("starts empty with an add control and the how-we-verify block", () => {
    renderEditor();
    expect(screen.getByText(CHANNELS_EDITOR.empty)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: CHANNELS_EDITOR.addChannel })).toBeInTheDocument();
    expect(screen.getByLabelText(CHANNELS_EDITOR.howWeVerify.label)).toBeInTheDocument();
  });

  it("adds and removes a channel", () => {
    renderEditor();
    addChannel();
    expect(screen.getByLabelText(CHANNELS_EDITOR.fields.handleOrUrl.label)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: CHANNELS_EDITOR.remove }));
    expect(screen.getByText(CHANNELS_EDITOR.empty)).toBeInTheDocument();
  });

  it("a fresh channel is blocked on handle and on being unverified, and clears as it is completed", () => {
    renderEditor();
    addChannel();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["no-handle"])).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["unverified"])).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(CHANNELS_EDITOR.fields.handleOrUrl.label), {
      target: { value: "https://okonkwo.example.ng" },
    });
    // Handle present but still unverified → blocked only on verification.
    expect(screen.queryByText(PUBLISH_BLOCKER_COPY["no-handle"])).not.toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCKER_COPY["unverified"])).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: new RegExp(CHANNELS_EDITOR.verified.label) }));
    expect(screen.getByText(CHANNELS_EDITOR.publishable)).toBeInTheDocument();
  });

  it("nudges for the how-we-verify note once there is a channel", () => {
    renderEditor();
    expect(screen.queryByText(CHANNELS_EDITOR.howWeVerify.missingNote)).not.toBeInTheDocument();
    addChannel();
    expect(screen.getByText(CHANNELS_EDITOR.howWeVerify.missingNote)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(CHANNELS_EDITOR.howWeVerify.label), {
      target: { value: "Confirmed against the office’s own website." },
    });
    expect(screen.queryByText(CHANNELS_EDITOR.howWeVerify.missingNote)).not.toBeInTheDocument();
  });

  it("blocks save with a required error when a channel has no handle", async () => {
    renderEditor();
    addChannel();
    fireEvent.click(screen.getByRole("button", { name: CHANNELS_EDITOR.save }));
    expect(await screen.findByText(CHANNELS_EDITOR.requiredHandle)).toBeInTheDocument();
    expect(screen.queryByText(CHANNELS_EDITOR.pendingWritePath.heading)).not.toBeInTheDocument();
  });

  it("a clean save reports the honest not-saved-yet notice", async () => {
    renderEditor();
    addChannel();
    fireEvent.change(screen.getByLabelText(CHANNELS_EDITOR.fields.handleOrUrl.label), {
      target: { value: "https://okonkwo.example.ng" },
    });
    fireEvent.click(screen.getByRole("button", { name: CHANNELS_EDITOR.save }));
    expect(await screen.findByText(CHANNELS_EDITOR.pendingWritePath.heading)).toBeInTheDocument();
  });

  it("flags an unsafe-scheme handle on save", async () => {
    renderEditor();
    addChannel();
    // A javascript: scheme is rejected for any kind (the default kind here is website).
    fireEvent.change(screen.getByLabelText(CHANNELS_EDITOR.fields.handleOrUrl.label), {
      target: { value: "javascript:alert(1)" },
    });
    fireEvent.click(screen.getByRole("button", { name: CHANNELS_EDITOR.save }));
    expect(await screen.findByText(CHANNELS_EDITOR.badUrl)).toBeInTheDocument();
  });
});
