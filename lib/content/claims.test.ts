import { describe, expect, it } from "vitest";
import {
  type Claim,
  claimEntries,
  claimsFileSchema,
  EMPTY_CLAIMS,
  hasEnoughSources,
  type Source,
  sourceSite,
} from "./claims";

const source = (changes: Partial<Source> = {}): Source => ({
  url: "https://example.com/nota",
  title: "Nota",
  consultedOn: "2026-12-26",
  supports: "Segundo párrafo",
  class: "otra",
  ...changes,
});

const claim = (changes: Partial<Claim> = {}): Claim => ({
  subject: "01-uno",
  statement: "El faro es de 1920.",
  type: "hecho",
  sources: [source()],
  verdict: { status: "pendiente" },
  ...changes,
});

const parses = (value: unknown) => claimsFileSchema.safeParse(value).success;

describe("claimsFileSchema", () => {
  it("accepts an empty file and pending claims without sources", () => {
    expect(claimsFileSchema.parse({})).toEqual(EMPTY_CLAIMS);
    expect(parses({ claims: [claim({ sources: [] })] })).toBe(true);
  });

  it.each(["https://museo.gob.ar/a", "http://museo.gob.ar/a"])("accepts %s", (url) => {
    expect(parses({ claims: [claim({ sources: [source({ url })] })] })).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,hola",
    "ftp://museo.gob.ar/a",
    "file:///etc/hosts",
    "//museo.gob.ar/a",
    "museo.gob.ar/a",
    "https://localhost/a",
  ])("rejects the URL %s", (url) => {
    expect(parses({ claims: [claim({ sources: [source({ url })] })] })).toBe(false);
  });

  it.each([
    ["type", { type: "rumor" }],
    ["extra field", { author: "x" }],
    ["verdict without note or date", { verdict: { status: "respaldado" } }],
    ["impossible date", { verdict: { status: "respaldado", note: "n", date: "2026-02-30" } }],
    ["source without class", { sources: [{ ...source(), class: undefined }] }],
  ])("rejects a wrong claim: %s", (_name, changes) => {
    expect(parses({ claims: [{ ...claim(), ...changes }] })).toBe(false);
  });
});

describe("sourceSite", () => {
  it.each([
    ["https://www.example.com/a", "example.com"],
    ["https://blog.example.com/a", "example.com"],
    ["https://WWW.Example.com:8080/a", "example.com"],
    ["https://turismo.ushuaia.gob.ar/a", "ushuaia.gob.ar"],
    ["https://www.bbc.co.uk/a", "bbc.co.uk"],
    ["https://web.archive.org/web/2020/https://www.example.com/a", "example.com"],
    ["https://web.archive.org/about", "archive.org"],
  ])("%s belongs to %s", (url, site) => {
    expect(sourceSite(url)).toBe(site);
  });
});

describe("hasEnoughSources", () => {
  const other = (url: string) => source({ url });

  it.each(["primaria", "institucional"] as const)("one %s source is enough for a fact", (kind) => {
    expect(hasEnoughSources(claim({ sources: [source({ class: kind })] }))).toBe(true);
  });

  it("two independent sources are enough for a fact", () => {
    const sources = [other("https://uno.com/a"), other("https://dos.com/a")];
    expect(hasEnoughSources(claim({ sources }))).toBe(true);
  });

  it.each([
    ["none", []],
    ["one", [other("https://uno.com/a")]],
    ["two of the same site", [other("https://uno.com/a"), other("https://blog.uno.com/b")]],
  ])("%s is not enough for a fact", (_name, sources) => {
    expect(hasEnoughSources(claim({ sources }))).toBe(false);
  });

  it.each(["leyenda", "disputado"] as const)("a %s needs at least one source", (type) => {
    expect(hasEnoughSources(claim({ type }))).toBe(true);
    expect(hasEnoughSources(claim({ type, sources: [] }))).toBe(false);
  });
});

describe("claimEntries", () => {
  const place = { lat: -54.8, lng: -68.3, sources: [source()], verdict: { status: "pendiente" } } as const;

  it("lists the claims of one subject with readable labels, and its location", () => {
    const claims = {
      claims: [
        claim({ statement: "A" }),
        claim({ statement: "B", type: "leyenda" }),
        claim({ statement: "C", type: "disputado" }),
        claim({ statement: "D", subject: "tour" }),
      ],
      coordinates: { "01-uno": { ...place, sources: [source()] } },
    };
    expect(claimEntries(claims, "01-uno").map(({ label, text }) => [label, text])).toEqual([
      [null, "A"],
      ["Leyenda", "B"],
      ["Dato en disputa", "C"],
      [null, "Ubicación en el mapa"],
    ]);
    expect(claimEntries(claims, "tour").map(({ text }) => text)).toEqual(["D"]);
  });

  it("is empty when nothing has sources", () => {
    expect(claimEntries(EMPTY_CLAIMS, "01-uno")).toEqual([]);
    expect(claimEntries({ claims: [claim({ sources: [] })], coordinates: {} }, "01-uno")).toEqual([]);
  });
});
