import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PublishWorkspace } from "./PublishWorkspace";
import { PUBLISH_WORKSPACE, PUBLISH_BLOCK_COPY, PUBLISH_WARNING_COPY } from "./publishWorkspaceMessages";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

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
  status: "verified",
  verifiedAt: "2026-12-01T00:00:00Z",
  lastCheckedAt: "2026-11-01",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
};

const publisher = { id: "pub-1", name: "Ngozi (publisher)" };
const record = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({ ...BASE, ...over });

function renderWorkspace(records: PoliticianRecord[]) {
  return render(<PublishWorkspace records={records} publisher={publisher} />);
}

describe("PublishWorkspace", () => {
  it("shows the empty state when nothing is ready to publish", () => {
    renderWorkspace([]);
    expect(screen.getByText(PUBLISH_WORKSPACE.empty)).toBeInTheDocument();
  });

  it("states publishing is a separate step from verifying, and captures the publisher identity", () => {
    renderWorkspace([record()]);
    expect(screen.getByText(/separate, deliberate step/i)).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_WORKSPACE.publishingAs(publisher.name))).toBeInTheDocument();
  });

  it("publishes a clean record and gives an HONEST deferred result (recorded, not yet live)", async () => {
    renderWorkspace([record()]);
    fireEvent.click(screen.getByRole("button", { name: PUBLISH_WORKSPACE.publish }));
    await waitFor(() => {
      const alert = screen.getByText(PUBLISH_WORKSPACE.result.pending);
      expect(alert).toBeInTheDocument();
      // It must NOT claim the record is live.
      expect(alert.textContent).toMatch(/not yet live/i);
    });
  });

  it("shows the blocking reasons and keeps Publish disabled when the record is not publishable", () => {
    renderWorkspace([record({ hasSourceProblem: true, missingFields: ["office"] })]);
    expect(screen.getByText(PUBLISH_BLOCK_COPY.unresolved_source_problem)).toBeInTheDocument();
    expect(screen.getByText(PUBLISH_BLOCK_COPY.required_fields_missing)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: PUBLISH_WORKSPACE.publish })).toBeDisabled();
  });

  it("requires acknowledging the AI-populated warning before Publish is enabled", async () => {
    renderWorkspace([record({ origin: "ai" })]);
    const publishBtn = screen.getByRole("button", { name: PUBLISH_WORKSPACE.publish });
    expect(publishBtn).toBeDisabled();
    fireEvent.click(screen.getByLabelText(PUBLISH_WARNING_COPY.ai_populated.label));
    await waitFor(() => expect(publishBtn).toBeEnabled());
  });
});
