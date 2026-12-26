import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/generate-audio.ts");
const fixture = path.join(repoRoot, "lib/content/__fixtures_published__");

let dir: string;

/** Si alguna prueba no frenara a tiempo, tampoco saldría a la red. */
const NO_NETWORK = `--import=data:text/javascript,${encodeURIComponent(
  'globalThis.fetch = () => { throw new Error("network used"); };',
)}`;

// Entorno propio, sin la clave que pueda tener quien corre las pruebas.
const run = (args: string[], env: Record<string, string> = {}) =>
  spawnSync(tsx, [script, ...args], {
    cwd: dir,
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: process.env.PATH, NODE_OPTIONS: NO_NETWORK, ...env },
  });

const audioFile = () => path.join(dir, "content/tours/faro/audio.json");

const completeConfig = () => {
  const file = path.join(dir, "content/voice.json");
  const config = JSON.parse(readFileSync(file, "utf8"));
  const [model] = Object.keys(config.pricing.usdPer1000Characters);
  writeFileSync(file, JSON.stringify({ ...config, voice: "una-voz", model, subscriptionPaidUsd: 0 }));
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "generate-audio-"));
  cpSync(path.join(fixture, "tours"), path.join(dir, "content/tours"), { recursive: true });
  cpSync(path.join(fixture, "public"), path.join(dir, "public"), { recursive: true });
  for (const file of ["content/voice.json", "content/voice-spend.json"]) {
    cpSync(path.join(repoRoot, file), path.join(dir, file));
  }
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:audio", () => {
  it("generates with the fake provider", () => {
    rmSync(audioFile());
    const { status, stdout, stderr } = run(["faro", "--fake"], { CI: "true" });
    expect(stderr).toBe("");
    expect(status).toBe(0);
    expect(stdout).toContain("02-muelle: listo");
    expect(JSON.parse(readFileSync(audioFile(), "utf8")).points["01-faro"].voice).toBe("fake");
  });

  it("refuses the real provider in CI", () => {
    completeConfig();
    const { status, stderr } = run(["faro"], { CI: "true" });
    expect(status).toBe(1);
    expect(stderr).toContain("En CI");
  });

  it("shows the cost with --dry-run and needs the key to generate", () => {
    completeConfig();
    const dryRun = run(["faro", "--dry-run"]);
    expect(dryRun.stderr).toBe("");
    expect(dryRun.status).toBe(0);
    expect(dryRun.stdout).toContain("Costo estimado: US$");

    const real = run(["faro"]);
    expect(real.status).toBe(1);
    expect(real.stderr).toBe("Falta la variable de entorno ELEVENLABS_API_KEY.\n");
  });

  it("refuses to exceed the budget without a terminal", () => {
    completeConfig();
    const file = path.join(dir, "content/voice.json");
    const config = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...config, subscriptionPaidUsd: 15 }));
    const { status, stdout, stderr } = run(["faro"], { ELEVENLABS_API_KEY: "clave-inventada" });
    expect(status).toBe(1);
    expect(stderr).toContain("terminal interactiva");
    expect(stdout + stderr).not.toContain("clave-inventada");
  });
});
