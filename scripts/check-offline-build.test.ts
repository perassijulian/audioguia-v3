import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { liveTourVersion, toLiveTourData } from "../lib/content/live-tour";
import { loadTour } from "../lib/content/load";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/check-offline-build.ts");
const TOUR_DIR = ".next/server/app/recorridos/dev-test";
const AUDIOS = ["01-uno.997c4c7b", "02-dos.7dba7f84", "03-tres.d8ebfd82"];
const AUDIO_BYTES = 4;

let dir: string;
let version: string;

const write = (file: string, body: string) => {
  mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  writeFileSync(path.join(dir, file), body);
};

const run = () => {
  const { status, stderr } = spawnSync(tsx, [script], { cwd: dir, encoding: "utf8" });
  return { status, stderr };
};

const pageWith = (script: string) =>
  `<main data-version="${version}"></main><script src="/_next/static/chunks/${script}"></script>`;

beforeEach(async () => {
  const { tour } = await loadTour("dev-test", path.join(repoRoot, "content/tours"));
  version = liveTourVersion(toLiveTourData(tour!, true));
  dir = mkdtempSync(path.join(tmpdir(), "offline-build-"));
  cpSync(path.join(repoRoot, "content"), path.join(dir, "content"), { recursive: true });
  const audios = AUDIOS.map((name) => `audio/dev-test/${name}.wav`);
  for (const file of audios) write(`public/${file}`, "x".repeat(AUDIO_BYTES));
  write(".next/static/chunks/a.js", "ab");
  write(".next/static/service-worker/root.js", "x");
  write(`${TOUR_DIR}/en-vivo.html`, pageWith("a.js"));
  const files = [
    { url: "/_next/static/chunks/a.js", bytes: 2 },
    ...audios.map((file) => ({ url: `/${file}`, bytes: AUDIO_BYTES })),
  ];
  write(`${TOUR_DIR}/archivos.json.body`, JSON.stringify({ version, files }));
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("check-offline-build", () => {
  it("passes when the list has everything the build has", () => {
    expect(run()).toEqual({ status: 0, stderr: "" });
  });

  it("fails when a file was built after the list", () => {
    write(".next/static/chunks/late.js", "x");
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain("dev-test: the list differs from the build");
  });

  it("fails when the page uses a file that is not in the list", () => {
    write(`${TOUR_DIR}/en-vivo.html`, pageWith("b.js"));
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain("dev-test: the page uses files that are not in the list");
  });

  it("fails when the page has other data than the list", () => {
    write(`${TOUR_DIR}/en-vivo.html`, pageWith("a.js").replace(version, "0"));
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain("dev-test: the page has other data than the list");
  });

  it("fails when the worker was not built", () => {
    rmSync(path.join(dir, ".next/static/service-worker"), { recursive: true });
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toContain("service-worker");
  });
});
