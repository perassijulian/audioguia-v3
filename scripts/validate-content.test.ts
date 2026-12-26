import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/validate-content.ts");

let dir: string;

const run = () => {
  const { status, stdout, stderr } = spawnSync(tsx, [script], { cwd: dir, encoding: "utf8" });
  return { status, stdout, stderr };
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "validate-"));
  for (const slug of ["primero", "segundo"]) {
    cpSync(path.join(repoRoot, "lib/content/__fixtures__/ok"), path.join(dir, "content/tours", slug), {
      recursive: true,
    });
  }
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:validate", () => {
  it("exits with 0 when every tour is valid", () => {
    const { status, stderr } = run();
    expect(stderr).toBe("");
    expect(status).toBe(0);
  });

  it("prints the problems of every tour and exits with 1", () => {
    writeFileSync(path.join(dir, "content/tours/primero/tour.json"), "{ roto");
    cpSync(
      path.join(dir, "content/tours/segundo/points/01-uno.md"),
      path.join(dir, "content/tours/segundo/points/02-dos.md"),
    );
    const { status, stderr } = run();
    expect(status).toBe(1);
    expect(stderr).toMatch(/^primero: tour\.json: /m);
    expect(stderr).toMatch(/^segundo: points\/02-dos\.md: .*overlap/m);
  });
});
