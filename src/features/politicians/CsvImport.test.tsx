import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, beforeAll } from "vitest";

import { CsvImport } from "./CsvImport";
import { CSV_IMPORT } from "./csvImportMessages";

// jsdom's File/Blob may lack .text() depending on the environment; the component awaits file.text(). Provide a
// deterministic polyfill so the upload path is exercised exactly as in a browser.
beforeAll(() => {
  if (typeof Blob.prototype.text !== "function") {
    Blob.prototype.text = function text(this: Blob) {
      return Promise.resolve((this as unknown as { __content?: string }).__content ?? "");
    };
  }
});

const HEADER = "full_name,office,level,constituency,state,pronoun,primary_source_url";
const SOURCE = "https://assembly.example.test/record";

function upload(contents: string, name = "import.csv") {
  const file = new File([contents], name, { type: "text/csv" });
  // Back the polyfill (above) with the raw text, in case this jsdom build's File.text() is the stub.
  Object.defineProperty(file, "__content", { value: contents });
  const input = screen.getByLabelText(CSV_IMPORT.fileLabel);
  fireEvent.change(input, { target: { files: [file] } });
}

describe("CsvImport", () => {
  it("renders the upload step with a labelled file input and the honest intro", () => {
    render(<CsvImport />);
    expect(screen.getByRole("heading", { level: 1, name: CSV_IMPORT.title })).toBeInTheDocument();
    expect(screen.getByLabelText(CSV_IMPORT.fileLabel)).toBeInTheDocument();
    expect(screen.getByText(/nothing is published/i)).toBeInTheDocument();
  });

  it("previews a clean row as New and enables commit", async () => {
    render(<CsvImport />);
    upload(`${HEADER}\nBola Adeyemi,Governor,state,Lagos East,Lagos,he/him,${SOURCE}`);
    expect(await screen.findByText(CSV_IMPORT.counts.heading)).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Bola Adeyemi" })).toBeInTheDocument();
    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: CSV_IMPORT.commit })).toBeEnabled();
  });

  it("flags a row with a missing source and shows the reason + held-back hint", async () => {
    render(<CsvImport />);
    upload(`${HEADER}\nNgozi Eze,Senator,federal,Imo North,Imo,she/her,`);
    expect(await screen.findByText("Flag")).toBeInTheDocument();
    expect(screen.getByText(/missing primary source/i)).toBeInTheDocument();
    // All rows flagged → nothing to commit → the button is disabled.
    expect(screen.getByRole("button", { name: CSV_IMPORT.commit })).toBeDisabled();
  });

  it("flags a spreadsheet-formula cell (CSV injection)", async () => {
    render(<CsvImport />);
    upload(`${HEADER}\n=HYPERLINK("http://evil"),Senator,federal,Imo North,Imo,she/her,${SOURCE}`);
    expect(await screen.findByText("Flag")).toBeInTheDocument();
    expect(screen.getByText(/formula character/i)).toBeInTheDocument();
  });

  it("shows an honest 'validated — not saved yet' notice on commit, never claiming a save", async () => {
    render(<CsvImport />);
    upload(`${HEADER}\nBola Adeyemi,Governor,state,Lagos East,Lagos,he/him,${SOURCE}`);
    const commit = await screen.findByRole("button", { name: CSV_IMPORT.commit });
    fireEvent.click(commit);
    expect(await screen.findByText(/nothing is saved yet/i)).toBeInTheDocument();
  });

  it("shows a fatal error for a file missing a required column", async () => {
    render(<CsvImport />);
    upload("full_name,office\nAmara,Senator");
    expect(await screen.findByText(/required column/i)).toBeInTheDocument();
    expect(screen.queryByText(CSV_IMPORT.counts.heading)).not.toBeInTheDocument();
  });

  it("rejects an oversized file by its byte size before reading it", async () => {
    render(<CsvImport />);
    const input = screen.getByLabelText(CSV_IMPORT.fileLabel);
    const file = new File(["small content"], "huge.csv", { type: "text/csv" });
    Object.defineProperty(file, "size", { value: 6_000_000 }); // over MAX_IMPORT_BYTES, without allocating it
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByText(/too large/i)).toBeInTheDocument();
    expect(screen.queryByText(CSV_IMPORT.counts.heading)).not.toBeInTheDocument();
  });

  it("surfaces ignored unknown columns", async () => {
    render(<CsvImport />);
    upload(`${HEADER},nickname\nBola,Gov,state,Seat,Lagos,he/him,${SOURCE},BJ`);
    expect(await screen.findByText(/columns ignored/i)).toBeInTheDocument();
    expect(screen.getByText(/nickname/)).toBeInTheDocument();
  });
});
