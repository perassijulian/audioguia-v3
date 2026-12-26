import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/make-test-tones.ts");
const HEADER_BYTES = 44;
const SAMPLE_RATE = 8000;

let dir: string;
let audio: { points: Record<string, { file: string; hash: string; fileHash: string; durationS: number }> };

const readWav = (id: string) => readFileSync(path.join(dir, "public", audio.points[id].file));

const countBeeps = (wav: Buffer, fromS: number, toS: number) => {
  const windowSamples = SAMPLE_RATE / 100;
  let beeps = 0;
  let wasLoud = false;
  for (let start = fromS * SAMPLE_RATE; start < toS * SAMPLE_RATE; start += windowSamples) {
    let peak = 0;
    for (let i = start; i < start + windowSamples; i++) {
      peak = Math.max(peak, Math.abs(wav.readInt16LE(HEADER_BYTES + i * 2)));
    }
    const isLoud = peak > 1000;
    if (isLoud && !wasLoud) beeps++;
    wasLoud = isLoud;
  }
  return beeps;
};

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "tones-"));
  mkdirSync(path.join(dir, "content/tours/dev-test"), { recursive: true });
  mkdirSync(path.join(dir, "public/audio/dev-test"), { recursive: true });
  writeFileSync(path.join(dir, "public/audio/dev-test/01-uno.00000000.wav"), "viejo");
  const { status, stderr } = spawnSync(tsx, [script], { cwd: dir, encoding: "utf8" });
  expect(stderr).toBe("");
  expect(status).toBe(0);
  audio = JSON.parse(readFileSync(path.join(dir, "content/tours/dev-test/audio.json"), "utf8"));
});

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:test-tones", () => {
  it("replaces the old files with one per point", () => {
    const files = Object.values(audio.points).map(({ file }) => path.basename(file));
    expect(Object.keys(audio.points)).toEqual(["01-uno", "02-dos", "03-tres"]);
    expect(readdirSync(path.join(dir, "public/audio/dev-test")).sort()).toEqual(files);
  });

  it.each([
    ["01-uno", 1],
    ["02-dos", 2],
    ["03-tres", 3],
  ])("%s plays groups of %i beeps every 2 s for 20 s", (id, beeps) => {
    const wav = readWav(id);
    expect(wav.toString("latin1", 0, 4)).toBe("RIFF");
    expect(wav.toString("latin1", 8, 12)).toBe("WAVE");
    expect(wav.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect((wav.length - HEADER_BYTES) / 2 / SAMPLE_RATE).toBe(20);
    expect(audio.points[id].durationS).toBe(20);
    for (let second = 0; second < 20; second += 2) {
      expect(countBeeps(wav, second, second + 2)).toBe(beeps);
    }
  });

  it("names each file after its own content", () => {
    for (const [id, { file, hash, fileHash }] of Object.entries(audio.points)) {
      expect(createHash("sha256").update(readWav(id)).digest("hex")).toBe(fileHash);
      expect(hash).toBe(fileHash);
      expect(file).toBe(`audio/dev-test/${id}.${hash.slice(0, 8)}.wav`);
    }
  });
});
