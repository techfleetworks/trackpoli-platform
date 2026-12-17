import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

import { ReviewWorkspace } from "./ReviewWorkspace";
import { REVIEW_WORKSPACE, REVIEW_CHECKLIST_COPY } from "./reviewWorkspaceMessages";
import { ERROR_SENTENCES } from "./recordErrorMessages";
import * as reviewService from "@/services/politicians/reviewWorkspace";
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
  status: "awaiting_review",
  verified: false,
  lastCheckedAt: "2026-11-01",
  sourceCount: 3,
  hasSourceProblem: false,
  missingFields: [],
  origin: "admin",
};

const reviewer = { id: "rev-1", name: "Ngozi (reviewer)" };
const record = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({ ...BASE, ...over });

function renderWorkspace(records: PoliticianRecord[]) {
  return render(<ReviewWorkspace records={records} reviewer={reviewer} />);
}

function tickAll() {
  for (const key of ["sourceAttachedDated", "matchesSource", "factOpinionMarked", "noUnresolvedConflict", "pronounCorrect"] as const) {
    fireEvent.click(screen.getByLabelText(REVIEW_CHECKLIST_COPY[key].label));
  }
}

describe("ReviewWorkspace", () => {
  it("shows the empty state when nothing is awaiting review", () => {
    renderWorkspace([]);
    expect(screen.getByText(REVIEW_WORKSPACE.empty)).toBeInTheDocument();
  });

  it("renders the queue, the checklist, and the captured reviewer identity", () => {
    renderWorkspace([record()]);
    expect(screen.getByText(REVIEW_WORKSPACE.reviewingAs(reviewer.name))).toBeInTheDocument();
    for (const key of Object.keys(REVIEW_CHECKLIST_COPY) as (keyof typeof REVIEW_CHECKLIST_COPY)[]) {
      expect(screen.getByLabelText(REVIEW_CHECKLIST_COPY[key].label)).toBeInTheDocument();
    }
  });

  it("intro states verify is not publish", () => {
    renderWorkspace([record()]);
    expect(screen.getByText(/does NOT publish/i)).toBeInTheDocument();
  });

  it("keeps Verify disabled until every item passes, then gives an HONEST deferred result (verified, not saved, never publishes)", async () => {
    renderWorkspace([record()]);
    const verify = screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.verify });
    expect(verify).toBeDisabled();

    tickAll();
    expect(verify).toBeEnabled();

    fireEvent.click(verify);
    const status = await screen.findByRole("status");
    expect(status.textContent).toMatch(/"verified"/);
    expect(status.textContent).toMatch(/Nothing is saved yet/i);
    expect(status.textContent).toMatch(/never publishes/i);
  });

  it("blocks the conflict item and keeps Verify disabled when a source conflict is unresolved", () => {
    renderWorkspace([record({ hasSourceProblem: true })]);
    const conflict = screen.getByLabelText(REVIEW_CHECKLIST_COPY.noUnresolvedConflict.label);
    expect(conflict).toBeDisabled();
    expect(screen.getByText(/source conflict is unresolved/i)).toBeInTheDocument();
    // Tick the four tickable items; Verify must still be disabled because the blocked conflict item cannot pass.
    for (const key of ["sourceAttachedDated", "matchesSource", "factOpinionMarked", "pronounCorrect"] as const) {
      fireEvent.click(screen.getByLabelText(REVIEW_CHECKLIST_COPY[key].label));
    }
    expect(screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.verify })).toBeDisabled();
  });

  it("blocks the source item when there is no dated source", () => {
    renderWorkspace([record({ sourceCount: 0 })]);
    expect(screen.getByLabelText(REVIEW_CHECKLIST_COPY.sourceAttachedDated.label)).toBeDisabled();
  });

  it("requires a reason to return a record for correction", async () => {
    renderWorkspace([record()]);
    fireEvent.click(screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.needsCorrection }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/reason/i);
  });

  it("records a needs-correction decision once a reason is given", async () => {
    renderWorkspace([record()]);
    fireEvent.change(screen.getByLabelText(REVIEW_WORKSPACE.noteLabel), { target: { value: "The source link is dead." } });
    fireEvent.click(screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.needsCorrection }));
    const status = await screen.findByRole("status");
    expect(status.textContent).toMatch(/needs_correction/);
    expect(status.textContent).toMatch(/Nothing is saved yet/i);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps an error-arm §8.4 code to its shared sentence — never shows a raw code", async () => {
    // The pure function never raises `error`; the Phase 2 write path will. Mock it to prove the UI resolves
    // a closed §8.4 code through the shared code→sentence table (ADR-0069), not ad-hoc prose.
    vi.spyOn(reviewService, "submitReview").mockResolvedValue({ status: "error", code: "not_authorised" });
    renderWorkspace([record()]);
    fireEvent.change(screen.getByLabelText(REVIEW_WORKSPACE.noteLabel), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.needsCorrection }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(ERROR_SENTENCES.not_authorised);
    expect(alert.textContent).not.toMatch(/not_authorised/);
  });

  it("shows a neutral sentence on an unexpected throw — never coerces it into a specific code", async () => {
    vi.spyOn(reviewService, "submitReview").mockRejectedValue(new Error("network down"));
    renderWorkspace([record()]);
    fireEvent.change(screen.getByLabelText(REVIEW_WORKSPACE.noteLabel), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: REVIEW_WORKSPACE.decisions.needsCorrection }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(REVIEW_WORKSPACE.result.unexpected);
  });

  it("lets the reviewer switch records in the queue", () => {
    renderWorkspace([record(), record({ slug: "bello", fullName: "Bello Danjuma", office: "Governor, Kano" })]);
    fireEvent.click(screen.getByRole("button", { name: /Bello Danjuma/ }));
    expect(screen.getByRole("heading", { level: 3, name: "Bello Danjuma" })).toBeInTheDocument();
  });
});
