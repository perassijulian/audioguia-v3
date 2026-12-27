import { describe, expect, it } from "vitest";
import {
  type Claim,
  claimEntries,
  claimsFileSchema,
  EMPTY_CLAIMS,
  hasEnoughSources,
  type Source,
  sourceGroups,
  type Testimony,
  type WebSource,
} from "./claims";
import { sourceSite } from "./source-site";

const source = (changes: Partial<WebSource> = {}): WebSource => ({
  url: "https://example.com/nota",
  title: "Nota",
  consultedOn: "2026-12-26",
  supports: "Segundo párrafo",
  class: "otra",
  ...changes,
});

const testimony = (changes: Partial<Testimony> = {}): Testimony => ({
  kind: "testimonio",
  account: "De noche se escucha cantar a un marinero en el muelle.",
  teller: "una vecina del centro",
  heardOn: "2026-08",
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
    "https://web.archive.org/web/2020/https://%%%",
    "https://web.archive.org/web/2020/https://localhost/a",
    "https://web.archive.org/web/2020/",
    "https://web.archive.org/about",
  ])("rejects the URL %s", (url) => {
    expect(parses({ claims: [claim({ sources: [source({ url })] })] })).toBe(false);
  });

  it("rejects dates in the future and accepts today", () => {
    const today = new Date().toISOString().slice(0, 10);
    const future = "2999-01-01";
    const datesAt = (date: string) => [
      { claims: [claim({ sources: [source({ consultedOn: date })] })] },
      { claims: [claim({ verdict: { status: "respaldado", note: "n", date } })] },
      { claims: [claim({ verdict: { status: "sin-respaldo", note: "n", date } })] },
      { reviews: { "01-uno": { hash: "a".repeat(64), date } } },
    ];
    expect(datesAt(today).map(parses)).toEqual([true, true, true, true]);
    expect(datesAt(future).map(parses)).toEqual([false, false, false, false]);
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

describe("testimonies in claimsFileSchema", () => {
  const place = { lat: -54.8, lng: -68.3, verdict: { status: "pendiente" } };
  const messages = (value: unknown) =>
    claimsFileSchema.safeParse(value).error?.issues.map(({ path, message }) => [path.join("."), message]);

  it.each<[string, Source[]]>([
    ["alone", [testimony()]],
    ["next to a web source", [source(), testimony()]],
  ])("accepts one in a legend, %s", (_name, sources) => {
    const legend = claim({ type: "leyenda", sources });
    expect(claimsFileSchema.parse({ claims: [legend] }).claims).toEqual([legend]);
  });

  it.each<[Claim["type"], string, Source[]]>([
    ["hecho", "alone", [testimony()]],
    ["hecho", "next to sources that are enough", [source({ class: "primaria" }), testimony()]],
    ["disputado", "alone", [testimony()]],
    ["disputado", "next to a web source", [source(), testimony()]],
  ])("rejects one in a %s, %s", (type, _name, sources) => {
    expect(messages({ claims: [claim({ type, sources })] })).toEqual([
      ["claims.0.sources", 'a testimony can only support a "leyenda"'],
    ]);
  });

  it.each<[string, Source[]]>([
    ["alone", [testimony()]],
    ["next to a web source", [source(), testimony()]],
  ])("rejects one in the coordinates, %s", (_name, sources) => {
    expect(messages({ coordinates: { "01-uno": { ...place, sources } } })).toEqual([
      ["coordinates.01-uno.sources", "a testimony cannot support coordinates"],
    ]);
  });

  it.each(["2019", "2019-08"])("accepts that it was heard in %s", (heardOn) => {
    expect(parses({ claims: [claim({ type: "leyenda", sources: [testimony({ heardOn })] })] })).toBe(true);
  });

  it.each([
    ["no account", { account: " " }],
    ["no teller", { teller: undefined }],
    ["no date", { heardOn: undefined }],
    ["an exact day", { heardOn: "2019-08-14" }],
    ["an impossible month", { heardOn: "2019-13" }],
    ["a date in the future", { heardOn: "2999" }],
    ["a URL", { url: "https://example.com/nota" }],
    ["another kind", { kind: "rumor" }],
  ])("rejects one with %s", (_name, changes) => {
    const sources = [{ ...testimony(), ...changes }];
    expect(parses({ claims: [{ ...claim({ type: "leyenda" }), sources }] })).toBe(false);
  });
});

describe("sourceSite", () => {
  it.each([
    ["https://www.example.com/a", "example.com"],
    ["https://blog.example.com/a", "example.com"],
    ["https://WWW.Example.com:8080/a", "example.com"],
    ["https://turismo.ushuaia.gob.ar/a", "ushuaia.gob.ar"],
    ["https://www.bbc.co.uk/a", "bbc.co.uk"],
    ["https://www.imm.gub.uy/a", "imm.gub.uy"],
    ["https://uno.blogspot.com/a", "uno.blogspot"],
    ["https://uno.blogspot.com.ar/a", "uno.blogspot"],
    ["https://dos.blogspot.com/a", "dos.blogspot"],
    ["https://uno.wordpress.com/a", "uno.wordpress.com"],
    ["https://www.wordpress.com/a", "wordpress.com"],
    ["https://uno.github.io/a", "uno.github.io"],
    ["https://uno.wixsite.com/a", "uno.wixsite.com"],
    ["https://archive.org/details/un-libro", "archive.org"],
    ["https://books.google.com/books?id=abc", "google"],
    ["https://books.google.com.ar/books?id=abc", "google"],
    ["https://www.google.com/maps/place/x", "google"],
    ["https://google.example.com/url", "example.com"],
  ])("%s belongs to %s", (url, site) => {
    expect(sourceSite(url)).toBe(site);
  });

  it.each([
    "https://web.archive.org/web/2020/https://www.example.com/a",
    "https://web.archive.org/web/20200101000000/http://example.com:80/a",
    "https://web.archive.org/web/2020/www.example.com/a",
    "https://web.archive.org/web/2020/https:/example.com/a",
    "https://web.archive.org/web/2020id_/https://example.com/a",
    "https://web.archive.org/web/2020*/https://example.com/a",
    "https://web.archive.org/web/https://example.com/a",
    "https://web.archive.org/web/2020/https%3A%2F%2Fexample.com%2Fa",
    "https://web.archive.org/web/2020/HTTPS://EXAMPLE.com./a",
    "https://web.archive.org/web/2020/https://web.archive.org/web/2019/https://example.com/a",
    "http://archive.org/web/2020/https://example.com/a",
    "https://wayback.archive.org/web/2020/https://example.com/a",
  ])("the archived copy %s belongs to the original", (url) => {
    expect(sourceSite(url)).toBe("example.com");
  });

  it.each([
    "https://archive.ph/abcde",
    "https://archive.today/abcde",
    "https://archive.is/abcde",
    "https://archive.li/abcde",
    "https://archive.vn/abcde",
    "https://archive.fo/abcde",
    "https://archive.md/abcde",
    "https://example-com.translate.goog/a",
    "https://example-com.cdn.ampproject.org/c/s/example.com/a",
    "https://webcache.googleusercontent.com/search?q=cache:example.com",
    "https://bit.ly/abc",
    "https://t.co/abc",
    "https://tinyurl.com/abc",
    "https://goo.gl/abc",
    "https://maps.app.goo.gl/abc",
    "https://ow.ly/abc",
    "https://is.gd/abc",
    "https://buff.ly/abc",
    "https://cutt.ly/abc",
    "https://rebrand.ly/abc",
    "https://lnkd.in/abc",
    "https://share.google/abc",
    "https://translate.google.com/translate?u=https://example.com",
    "https://translate.google.com.ar/translate?u=https://example.com",
    "https://translate.google.cl/translate?u=https://example.com",
    "https://www.google.com/amp/s/example.com/a",
    "https://www.google.com.ar/url?q=https://example.com",
    "https://google.es/search?q=example",
    "https://arquivo.pt/wayback/2020/https://example.com/a",
    "https://www.wikiwand.com/es/articles/Ushuaia",
    "https://web.archive.org/web/2020/https://www.google.com/url?q=https://example.com",
    "https://web.archive.org/web/2020/https://archive.ph/abcde",
    "https://web.archive.org/web/2020/https://%%%",
  ])("%s has no known original", (url) => {
    expect(sourceSite(url)).toBeNull();
  });
});

describe("hasEnoughSources", () => {
  const other = (url: string) => source({ url });

  it.each(["primaria", "institucional"] as const)("one %s source is enough for a fact", (kind) => {
    expect(hasEnoughSources(claim({ sources: [source({ class: kind })] }))).toBe(true);
  });

  it("the class of an archived source still counts", () => {
    const sources = [source({ url: "https://archive.ph/abcde", class: "institucional" })];
    expect(hasEnoughSources(claim({ sources }))).toBe(true);
  });

  it("two independent sources are enough for a fact", () => {
    const sources = [other("https://uno.com/a"), other("https://dos.com/a")];
    expect(hasEnoughSources(claim({ sources }))).toBe(true);
  });

  it.each([
    ["none", []],
    ["one", [other("https://uno.com/a")]],
    ["one and an archived copy without scheme", [other("https://uno.com/a"), other("https://web.archive.org/web/2020/uno.com/a")]],
    ["one and a mirror", [other("https://uno.com/a"), other("https://archive.ph/abcde")]],
    ["two mirrors", [other("https://archive.ph/a"), other("https://uno-com.translate.goog/a")]],
    ["two of the same site", [other("https://uno.com/a"), other("https://blog.uno.com/b")]],
  ])("%s is not enough for a fact", (_name, sources) => {
    expect(hasEnoughSources(claim({ sources }))).toBe(false);
  });

  it("a testimony is not enough for a fact, nor counts as an independent source", () => {
    expect(hasEnoughSources(claim({ sources: [testimony()] }))).toBe(false);
    expect(hasEnoughSources(claim({ sources: [source(), testimony()] }))).toBe(false);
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
      ...EMPTY_CLAIMS,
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
    expect(claimEntries({ ...EMPTY_CLAIMS, claims: [claim({ sources: [] })] }, "01-uno")).toEqual([]);
  });
});

describe("sourceGroups", () => {
  const points = [
    { id: "01-uno", title: "Faro" },
    { id: "02-dos", title: "Muelle" },
    { id: "03-tres", title: "Plaza" },
  ];
  const place = { lat: -54.8, lng: -68.3, sources: [source()], verdict: { status: "pendiente" } } as const;

  it("keeps the sources of the tour and of every point, in the order of the walk", () => {
    const claims = {
      ...EMPTY_CLAIMS,
      claims: [
        claim({ statement: "C", subject: "03-tres" }),
        claim({ statement: "A" }),
        claim({ statement: "T", subject: "tour" }),
      ],
      coordinates: { "03-tres": { ...place, sources: [source()] } },
    };
    const groups = sourceGroups(claims, points).map(({ title, entries }) => [
      title,
      entries.map(({ text }) => text),
    ]);
    expect(groups).toEqual([
      ["Sobre el recorrido", ["T"]],
      ["Faro", ["A"]],
      ["Plaza", ["C", "Ubicación en el mapa"]],
    ]);
  });

  it("is empty when nothing has sources", () => {
    expect(sourceGroups(EMPTY_CLAIMS, points)).toEqual([]);
  });
});
