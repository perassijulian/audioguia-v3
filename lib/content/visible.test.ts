import { describe, expect, it } from "vitest";
import { formatIssue } from "./validate";
import { visible } from "./visible";

describe("visible", () => {
  it("escapes what a terminal would hide or run", () => {
    expect(visible("a\u001b[2K\r\nb\u202ec\u3164d")).toBe("a\\u{1b}[2K\\u{d}\\u{a}b\\u{202e}c\\u{3164}d");
  });

  it("leaves common text as it is", () => {
    expect(visible('¿"Ñandú" — 50 %?')).toBe('¿"Ñandú" — 50 %?');
  });

  it("is used to print the problems", () => {
    const issue = { tour: "t\u001b", path: "p\n", message: "m\u001b[1A" };
    expect(formatIssue(issue)).toBe("t\\u{1b}: p\\u{a}: m\\u{1b}[1A");
  });
});
