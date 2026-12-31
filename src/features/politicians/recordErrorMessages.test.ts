import { describe, expect, it } from "vitest";

import { ERROR_CODES } from "@/services/politicians/recordErrorCodes";
import { ERROR_SENTENCES, errorSentence } from "./recordErrorMessages";

// The §8.4 code → sentence table (ADR-0069). The completeness check is the point: a code with no sentence
// would let the browser fall back to a raw code, which Decision 2 forbids.

describe("ERROR_SENTENCES", () => {
  it("maps EVERY §8.4 code to a non-empty, non-code sentence", () => {
    for (const code of ERROR_CODES) {
      const sentence = ERROR_SENTENCES[code];
      expect(sentence, `missing sentence for ${code}`).toBeTruthy();
      expect(sentence.trim().length).toBeGreaterThan(0);
      // The sentence must be prose, never the raw code leaking through.
      expect(sentence).not.toBe(code);
    }
  });

  it("has no sentence for a code outside the closed set", () => {
    expect(Object.keys(ERROR_SENTENCES).sort()).toEqual([...ERROR_CODES].sort());
  });

  it("errorSentence resolves a code to its sentence", () => {
    expect(errorSentence("not_found")).toBe(ERROR_SENTENCES.not_found);
    expect(errorSentence("not_authorised")).toContain("permission");
  });
});
