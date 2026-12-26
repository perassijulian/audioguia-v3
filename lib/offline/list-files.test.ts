import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Tour } from "../content/schema";
import { listOfflineFiles } from "./list-files";

let dir: string;
let dirs: { staticDir: string; publicDir: string };

const write = (file: string, body: string) => {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), body);
};

const entry = (file: string) => ({
  file,
  hash: "x",
  fileHash: "x",
  durationS: 1,
  voice: "v",
  model: "m",
  settings: {},
});

const tour = {
  points: [{ id: "01-uno" }, { id: "02-dos" }, { id: "03-tres" }],
  audio: {
    "01-uno": entry("audio/centro/01-uno.aaaaaaaa.mp3"),
    "02-dos": entry("audio/centro/02-dos.bbbbbbbb.mp3"),
  },
} as unknown as Tour;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "offline-"));
  dirs = { staticDir: path.join(dir, "static"), publicDir: path.join(dir, "public") };
  write("public/audio/centro/01-uno.aaaaaaaa.mp3", "12345");
  write("public/audio/centro/01-uno.99999999.mp3", "old");
  write("public/audio/centro/02-dos.bbbbbbbb.mp3", "123");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("listOfflineFiles", () => {
  it("lists the build files and the audios of the tour, with their size", async () => {
    write("static/chunks/a.js", "ab");
    write("static/chunks/[root].css", "abc");
    write("static/immutable/media/geist.woff2", "abcd");
    expect(await listOfflineFiles(tour, dirs)).toEqual([
      { url: "/_next/static/chunks/%5Broot%5D.css", bytes: 3 },
      { url: "/_next/static/chunks/a.js", bytes: 2 },
      { url: "/_next/static/immutable/media/geist.woff2", bytes: 4 },
      { url: "/audio/centro/01-uno.aaaaaaaa.mp3", bytes: 5 },
      { url: "/audio/centro/02-dos.bbbbbbbb.mp3", bytes: 3 },
    ]);
  });

  it("leaves out the worker, the source maps and the build manifests", async () => {
    write("static/chunks/a.js", "ab");
    write("static/chunks/a.js.map", "x");
    write("static/service-worker/root.js", "x");
    write("static/build1/_buildManifest.js", "x");
    write("static/build1/_ssgManifest.js", "x");
    const urls = (await listOfflineFiles(tour, dirs)).map(({ url }) => url);
    expect(urls.filter((url) => url.startsWith("/_next/"))).toEqual(["/_next/static/chunks/a.js"]);
  });

  it("fails when there is no build: an empty list would pass for a whole one", async () => {
    await expect(listOfflineFiles(tour, dirs)).rejects.toThrow("ENOENT");
    mkdirSync(dirs.staticDir);
    await expect(listOfflineFiles(tour, dirs)).rejects.toThrow("no build files");
  });
});
