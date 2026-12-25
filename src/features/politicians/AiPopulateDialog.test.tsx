import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { AiPopulateDialog } from "./AiPopulateDialog";
import { AI_POPULATE, AI_FIELD_LABELS } from "./aiPopulateMessages";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";
import type { AiPopulatedMap } from "@/services/politicians/aiPopulate";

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
  status: "draft",
  verified: false,
  sourceCount: 0,
  hasSourceProblem: false,
  missingFields: [],
  aiPopulated: false,
};

function open(overrides: Partial<PoliticianRecord> = {}, aiPopulated?: AiPopulatedMap) {
  render(<AiPopulateDialog record={{ ...BASE, ...overrides }} aiPopulated={aiPopulated} />);
  fireEvent.click(screen.getByRole("button", { name: AI_POPULATE.trigger }));
  return screen.getByRole("dialog");
}

describe("AiPopulateDialog", () => {
  it("lists the AI-populatable fields and the governance (draft, never published)", () => {
    const dialog = open();
    expect(within(dialog).getByText(AI_POPULATE.description)).toBeInTheDocument();
    expect(within(dialog).getByText(/never published/i)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(AI_FIELD_LABELS.office)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(AI_FIELD_LABELS.shortBio)).toBeInTheDocument();
  });

  it("names the excluded fields and why (identity + pronoun are never AI-filled)", () => {
    const dialog = open();
    expect(within(dialog).getByText(AI_POPULATE.excludedHeading)).toBeInTheDocument();
    expect(within(dialog).getByText(/pronoun is set from the subject/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/identity is asserted by an administrator/i)).toBeInTheDocument();
    // Pronoun/full name are not offered as populatable fields.
    expect(within(dialog).queryByLabelText(/pronoun/i)).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/full name/i)).not.toBeInTheDocument();
  });

  it("does not offer LGA for a non-LGA record, but does for an LGA record", () => {
    expect(within(open()).queryByLabelText(AI_FIELD_LABELS.lga)).not.toBeInTheDocument();
    const lgaDialog = open({ level: "lga", lga: "Awka South" });
    // two dialogs now rendered; assert within the LGA one
    expect(within(lgaDialog).getByLabelText(AI_FIELD_LABELS.lga)).toBeInTheDocument();
  });

  it("disables Populate until a field is chosen, then gives an HONEST deferred result (nothing saved)", async () => {
    const dialog = open();
    const populate = within(dialog).getByRole("button", { name: AI_POPULATE.populate });
    expect(populate).toBeDisabled();

    fireEvent.click(within(dialog).getByLabelText(AI_FIELD_LABELS.shortBio));
    expect(populate).toBeEnabled();

    fireEvent.click(populate);
    const status = await within(dialog).findByRole("status");
    expect(status.textContent).toMatch(/nothing was generated or saved/i);
    expect(status.textContent).toMatch(/never published directly/i);
  });

  it("shows the ✦ AI-populated badge + source for a field already populated (provenance visible)", () => {
    const dialog = open({}, { shortBio: { sourceId: "s1", sourceLabel: "Assembly bio page" } });
    const bioRow = within(dialog).getByLabelText(AI_FIELD_LABELS.shortBio).closest("div")!.parentElement!;
    expect(within(bioRow).getByText(/AI-populated/)).toBeInTheDocument();
    expect(within(bioRow).getByText(/Assembly bio page/)).toBeInTheDocument();
  });

  it("shows the current value of a field so the admin knows what would be replaced", () => {
    const dialog = open();
    expect(within(dialog).getByText(AI_POPULATE.currentValue(BASE.office))).toBeInTheDocument();
  });
});
