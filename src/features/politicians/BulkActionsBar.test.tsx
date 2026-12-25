import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";

import { BulkActionsBar } from "./BulkActionsBar";
import { BULK_ACTIONS } from "./bulkActionsMessages";
import { listParties } from "@/services/parties/listParties";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

const make = (over: Partial<PoliticianRecord> = {}): PoliticianRecord => ({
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
  sourceCount: 2,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
  ...over,
});

function renderBar(records: PoliticianRecord[], onClear = vi.fn()) {
  render(<BulkActionsBar records={records} onClear={onClear} />);
  return { onClear };
}

describe("BulkActionsBar", () => {
  it("shows the selected count and the three actions", () => {
    renderBar([make(), make({ slug: "b" })]);
    expect(screen.getByText(BULK_ACTIONS.selectedCount(2))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BULK_ACTIONS.actions.sendToReview })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BULK_ACTIONS.actions.changeParty })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BULK_ACTIONS.actions.delete })).toBeInTheDocument();
  });

  it("send to review previews eligible/skipped, then gives an HONEST deferred result", async () => {
    renderBar([make({ slug: "a", status: "draft" }), make({ slug: "b", status: "published" })]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.actions.sendToReview }));
    // One eligible (draft), one skipped (published) listed with its reason.
    expect(screen.getByText(BULK_ACTIONS.confirm.sendToReview(1))).toBeInTheDocument();
    expect(screen.getByText(/published — edit it/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.confirm.proceed }));
    const status = await screen.findByRole("status");
    expect(status.textContent).toMatch(/Nothing is saved yet/i);
    expect(status.textContent).toMatch(/retried/i);
  });

  it("delete shows the recoverable note and skips a published record", () => {
    renderBar([make({ slug: "a", status: "draft" }), make({ slug: "b", status: "published" })]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.actions.delete }));
    expect(screen.getByText(BULK_ACTIONS.confirm.deleteNote)).toBeInTheDocument();
    expect(screen.getByText(/unpublish it before deleting/i)).toBeInTheDocument();
  });

  it("change party refuses a preview without a valid source (dated + sourced, §6a)", () => {
    renderBar([make({ partyAbbreviation: "APC" })]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.actions.changeParty }));
    // Choose a party but leave the source empty → fatal error.
    const other = listParties().find((p) => p.abbreviation !== "APC")!;
    fireEvent.keyDown(screen.getByLabelText(BULK_ACTIONS.changePartyForm.partyLabel), { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: `${other.abbreviation} — ${other.name}` }));
    fireEvent.change(screen.getByLabelText(BULK_ACTIONS.changePartyForm.dateLabel), { target: { value: "2026-10-01" } });
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.changePartyForm.next }));
    expect(screen.getByRole("alert").textContent).toMatch(/source/i);
  });

  it("change party previews and records a deferred result with a valid party, source and date", async () => {
    renderBar([make({ partyAbbreviation: "APC" })]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.actions.changeParty }));
    const other = listParties().find((p) => p.abbreviation !== "APC")!;
    fireEvent.keyDown(screen.getByLabelText(BULK_ACTIONS.changePartyForm.partyLabel), { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: `${other.abbreviation} — ${other.name}` }));
    fireEvent.change(screen.getByLabelText(BULK_ACTIONS.changePartyForm.sourceLabel), { target: { value: "https://inec.gov.ng/x" } });
    fireEvent.change(screen.getByLabelText(BULK_ACTIONS.changePartyForm.dateLabel), { target: { value: "2026-10-01" } });
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.changePartyForm.next }));
    expect(screen.getByText(BULK_ACTIONS.confirm.changeParty(1, other.abbreviation))).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.confirm.proceed }));
    const status = await screen.findByRole("status");
    expect(status.textContent).toMatch(/Nothing is saved yet/i);
  });

  it("disables Confirm when nothing is eligible", () => {
    renderBar([make({ status: "published" })]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.actions.sendToReview }));
    expect(screen.getByRole("button", { name: BULK_ACTIONS.confirm.proceed })).toBeDisabled();
  });

  it("clears the selection", () => {
    const { onClear } = renderBar([make()]);
    fireEvent.click(screen.getByRole("button", { name: BULK_ACTIONS.clear }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});
