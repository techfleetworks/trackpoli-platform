import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";

import { PromisesEditor } from "./PromisesEditor";
import { PROMISES_EDITOR } from "./promisesEditorMessages";
import { ERROR_SENTENCES } from "./recordErrorMessages";
import * as promisesService from "@/services/politicians/promisesEditor";
import type { PoliticianRecord } from "@/services/politicians/politicianTypes";

// G6 roll-out (ADR-0073): the promises save seam's error arm now carries a closed §8.4 code the form maps to
// the shared sentence. The pure function never raises `error`; the Phase 2 write path will. Spy on the one
// export (keeping the real validation/row helpers) to prove the UI resolves the code to a sentence and never
// shows a raw code — and that a thrown rejection shows the neutral generic, not a fabricated code.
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
  origin: "admin",
};

describe("PromisesEditor — write-path failure (G6 §8.4 code)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps an error-arm §8.4 code to its shared sentence — never shows a raw code", async () => {
    vi.spyOn(promisesService, "savePromisesDraft").mockResolvedValue({ status: "error", code: "not_authorised" });
    render(<PromisesEditor record={RECORD} />);
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.save }));
    expect(await screen.findByText(ERROR_SENTENCES.not_authorised)).toBeInTheDocument();
    expect(screen.queryByText(/not_authorised/)).not.toBeInTheDocument();
    // Submit is re-enabled — never stuck on the pending label.
    expect(screen.getByRole("button", { name: PROMISES_EDITOR.save })).not.toBeDisabled();
  });

  it("shows the neutral generic on an unexpected throw — never a fabricated code", async () => {
    vi.spyOn(promisesService, "savePromisesDraft").mockRejectedValue(new Error("network down"));
    render(<PromisesEditor record={RECORD} />);
    fireEvent.click(screen.getByRole("button", { name: PROMISES_EDITOR.save }));
    expect(await screen.findByText(PROMISES_EDITOR.error)).toBeInTheDocument();
  });
});
