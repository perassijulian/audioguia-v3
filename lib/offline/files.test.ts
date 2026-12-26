import { describe, expect, it } from "vitest";
import { fakePage } from "./fake-page";
import { hasEveryFile, isFilePath, isLivePath, livePathFor, pageProblem } from "./files";

const ORIGIN = "https://guia.test";

describe("paths", () => {
  it("only the live page of a tour is a live path", () => {
    expect(isLivePath(livePathFor("centro"))).toBe(true);
    expect(isLivePath("/recorridos/centro")).toBe(false);
    expect(isLivePath("/recorridos/centro/archivos.json")).toBe(false);
    expect(isLivePath("/")).toBe(false);
  });

  it("only the build files and the audios are files", () => {
    expect(isFilePath("/_next/static/chunks/a.js")).toBe(true);
    expect(isFilePath("/audio/centro/01-uno.aaaaaaaa.mp3")).toBe(true);
    expect(isFilePath("/_next/image")).toBe(false);
    expect(isFilePath("/_next/static/service-worker/root.js")).toBe(false);
    expect(isFilePath("/recorridos/centro")).toBe(false);
  });
});

describe("hasEveryFile", () => {
  const manifest = {
    version: "v1",
    files: [
      { url: "/_next/static/chunks/%5Broot%5D.js", bytes: 1 },
      { url: "/audio/centro/01-uno.aaaaaaaa.mp3", bytes: 1 },
    ],
  };

  it("compares by path, with or without origin and query", () => {
    const used = [
      `${ORIGIN}/_next/static/chunks/%5Broot%5D.js?dpl=dpl_1`,
      "/audio/centro/01-uno.aaaaaaaa.mp3",
    ];
    expect(hasEveryFile(manifest, used, ORIGIN)).toBe(true);
  });

  it("is false when one file is not in the list", () => {
    expect(hasEveryFile(manifest, ["/audio/centro/01-uno.bbbbbbbb.mp3"], ORIGIN)).toBe(false);
  });

  it("ignores other sites and what is not a file of the app", () => {
    const used = ["https://otro.test/_next/static/chunks/x.js", "/favicon.ico"];
    expect(hasEveryFile(manifest, used, ORIGIN)).toBe(true);
  });
});

describe("pageProblem", () => {
  const VERSION = "0123456789abcdef";
  const APP = "/_next/static/chunks/app.js";
  const STYLE = "/_next/static/chunks/0a~b.css";
  const FONT = "/_next/static/media/geist-s.p.0r6.woff2";
  const audioOf = (i: number) => `/audio/centro/${String(i).padStart(2, "0")}-punto.aaaaaaaa.mp3`;
  const points = Array.from({ length: 40 }, (_, i) => ({
    id: `${i}`,
    title: `Un título de punto bastante largo, como los de verdad, número ${i}`,
    lat: -54.8 - i / 1000,
    lng: -68.3,
    radiusM: 35,
    audioSrc: audioOf(i),
  }));
  const data = `5:["$","$L6",null,${JSON.stringify({ slug: "centro", points, version: VERSION })}]`;

  const manifest = {
    version: VERSION,
    files: [APP, STYLE, FONT, ...points.map(({ audioSrc }) => audioSrc)].map((url) => ({
      url,
      bytes: 1,
    })),
  };
  const page = (changes: Partial<Parameters<typeof fakePage>[0]> = {}) =>
    fakePage({
      version: VERSION,
      scripts: [`${APP}?dpl=dpl_1`, "https://otro.test/widget.js"],
      links: [`${STYLE}?dpl=dpl_1`, FONT],
      data,
      ...changes,
    });
  const problemOf = (html: string) => pageProblem(html, manifest, ORIGIN);

  it("a tour longer than one block of data has no problem", () => {
    expect(data.length).toBeGreaterThan(4096);
    expect(problemOf(page())).toBeNull();
  });

  it.each([
    { name: "the path of an audio", text: audioOf(7) },
    { name: "the version", text: VERSION },
  ])("cutting the data at any character of $name is no problem", ({ text }) => {
    const start = data.indexOf(text);
    const cutsWithProblems = Array.from({ length: text.length + 1 }, (_, i) => start + i)
      .filter((cut) => problemOf(page({ cuts: [cut] })) !== null)
      .map((cut) => cut - start);
    expect(cutsWithProblems).toEqual([]);
  });

  it("does not take the version from the data: only the attribute counts", () => {
    expect(problemOf(page({ version: "fedcba9876543210" }))).toBe(
      `the page has the version fedcba9876543210 and the list has ${VERSION}`,
    );
  });

  it("says that the page does not have a version", () => {
    expect(problemOf(page().replace("data-tour-version", "data-other"))).toBe(
      "the page has no data-tour-version",
    );
  });

  it.each([
    { name: "script", changes: { scripts: [APP, "/_next/static/chunks/new.js?dpl=1"] } },
    { name: "link", changes: { links: ["/_next/static/chunks/new.js"] } },
  ])("names the file of a $name that is not in the list", ({ changes }) => {
    expect(problemOf(page(changes))).toBe(
      "the page uses files that are not in the list: /_next/static/chunks/new.js",
    );
  });
});
