import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect } from "vitest";

import { PublicPoliticianDirectory } from "./PublicPoliticianDirectory";
import { PUBLIC_POLITICIAN_FIXTURES } from "@/services/politicians/publicProfile.fixtures";

function searchFor(text: string) {
  fireEvent.change(screen.getByLabelText(/Search representatives/i), {
    target: { value: text },
  });
}

describe("PublicPoliticianDirectory", () => {
  it("has one h1 and lists every published politician on first render", () => {
    render(<PublicPoliticianDirectory />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(PUBLIC_POLITICIAN_FIXTURES.length);
  });

  it("reports the result count and pluralises it", () => {
    render(<PublicPoliticianDirectory />);
    expect(
      screen.getByText(`${PUBLIC_POLITICIAN_FIXTURES.length} representatives`),
    ).toBeInTheDocument();
    searchFor("amara"); // exactly one match -> singular
    expect(screen.getByText("1 representative")).toBeInTheDocument();
  });

  it("filters live as the user types and shows an empty state with no matches", () => {
    render(<PublicPoliticianDirectory />);
    searchFor("governor");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Bello Danjuma/i })).toBeInTheDocument();

    searchFor("no-such-person");
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    expect(screen.getByText(/No representatives match/i)).toBeInTheDocument();
  });

  it("each card links to its profile route", () => {
    render(<PublicPoliticianDirectory />);
    expect(screen.getByRole("link", { name: /Amara Okonkwo/i })).toHaveAttribute(
      "href",
      "/app/politicians/amara-okonkwo",
    );
  });
});
