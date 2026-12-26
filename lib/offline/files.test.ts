import { describe, expect, it } from "vitest";
import { filePathsIn, hasEveryFile, isFilePath, isLivePath, livePathFor } from "./files";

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

describe("filePathsIn", () => {
  it("finds scripts, styles, fonts, and what the page data names", () => {
    const html = `
      <link rel="stylesheet" href="/_next/static/chunks/0a~b.css?dpl=dpl_1" data-precedence="next"/>
      <link rel="preload" href="/_next/static/media/geist-s.p.0r6.woff2" as="font"/>
      <script src="/_next/static/chunks/main.js" async=""></script>
      <script>self.__next_f.push([1,"5:I[1,[\\"/_next/static/chunks/live.js\\"],\\"LiveTour\\"]"])</script>
      <script>self.__next_f.push([1,"{\\"audioSrc\\":\\"/audio/centro/01-uno.aaaaaaaa.mp3\\"}"])</script>
      <script src="/_next/static/chunks/main.js" async=""></script>`;
    expect(filePathsIn(html).sort()).toEqual([
      "/_next/static/chunks/0a~b.css",
      "/_next/static/chunks/live.js",
      "/_next/static/chunks/main.js",
      "/_next/static/media/geist-s.p.0r6.woff2",
      "/audio/centro/01-uno.aaaaaaaa.mp3",
    ]);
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
