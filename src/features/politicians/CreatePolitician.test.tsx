import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { CreatePolitician } from "./CreatePolitician";
import { CREATE_POLITICIAN } from "./createPoliticianMessages";

function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function fillValidNewRecord() {
  fill(CREATE_POLITICIAN.fields.fullName.label, "Tobias Mensah");
  fill(CREATE_POLITICIAN.fields.office.label, "Commissioner for Works, Kano");
  fill(CREATE_POLITICIAN.fields.constituency.label, "Kano");
  fill(CREATE_POLITICIAN.fields.state.label, "Kano");
  fill(CREATE_POLITICIAN.fields.primarySource.label, "https://example.org/profile");
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: CREATE_POLITICIAN.submit }));
}

describe("CreatePolitician", () => {
  it("renders the heading and the required fields with visible labels (happy path)", () => {
    render(<CreatePolitician />);
    expect(screen.getByRole("heading", { level: 1, name: CREATE_POLITICIAN.title })).toBeInTheDocument();
    expect(screen.getByLabelText(CREATE_POLITICIAN.fields.fullName.label)).toBeInTheDocument();
    expect(screen.getByLabelText(CREATE_POLITICIAN.fields.office.label)).toBeInTheDocument();
    expect(screen.getByLabelText(CREATE_POLITICIAN.fields.primarySource.label)).toBeInTheDocument();
  });

  it("shows per-field validation errors when submitted empty", async () => {
    render(<CreatePolitician />);
    submit();
    expect(await screen.findByText(/Enter the politician's full name/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter the office held or sought/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter the constituency or seat/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter the state/i)).toBeInTheDocument();
    expect(screen.getByText(/Add a primary source/i)).toBeInTheDocument();
  });

  it("rejects a non-http(s) primary source URL", async () => {
    render(<CreatePolitician />);
    fillValidNewRecord();
    fill(CREATE_POLITICIAN.fields.primarySource.label, "not-a-url");
    submit();
    expect(await screen.findByText(/valid source URL/i)).toBeInTheDocument();
  });

  it("warns about a possible duplicate and links to the existing record", async () => {
    render(<CreatePolitician />);
    fill(CREATE_POLITICIAN.fields.fullName.label, "Amara Okonkwo");
    fill(CREATE_POLITICIAN.fields.office.label, "Senator, Anambra Central");
    fill(CREATE_POLITICIAN.fields.constituency.label, "Anambra Central");
    fill(CREATE_POLITICIAN.fields.state.label, "Anambra");
    fill(CREATE_POLITICIAN.fields.primarySource.label, "https://example.org/a");
    submit();

    const panel = await screen.findByRole("alert", { name: CREATE_POLITICIAN.duplicate.heading });
    expect(within(panel).getByRole("link", { name: CREATE_POLITICIAN.duplicate.openExisting })).toHaveAttribute(
      "href",
      "/politicians/amara-okonkwo",
    );
  });

  it("creates anyway past a duplicate, reaching the honest 'not saved yet' notice", async () => {
    render(<CreatePolitician />);
    fill(CREATE_POLITICIAN.fields.fullName.label, "Amara Okonkwo");
    fill(CREATE_POLITICIAN.fields.office.label, "Senator, Anambra Central");
    fill(CREATE_POLITICIAN.fields.constituency.label, "Anambra Central");
    fill(CREATE_POLITICIAN.fields.state.label, "Anambra");
    fill(CREATE_POLITICIAN.fields.primarySource.label, "https://example.org/a");
    submit();

    fireEvent.click(await screen.findByRole("button", { name: CREATE_POLITICIAN.duplicate.createAnyway }));
    expect(await screen.findByText(CREATE_POLITICIAN.pendingWritePath.heading)).toBeInTheDocument();
  });

  it("a clean new record reaches the 'validated but not persisted' notice (no fake save)", async () => {
    render(<CreatePolitician />);
    fillValidNewRecord();
    submit();
    expect(await screen.findByText(CREATE_POLITICIAN.pendingWritePath.heading)).toBeInTheDocument();
    expect(screen.getByText(/Saving it to the database is the next step/i)).toBeInTheDocument();
  });
});
