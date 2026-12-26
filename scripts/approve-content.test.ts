import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/approve-content.ts");

let dir: string;
let approvalsFile: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "approve-"));
  cpSync(path.join(repoRoot, "lib/content/__fixtures_published__/tours"), path.join(dir, "content/tours"), {
    recursive: true,
  });
  approvalsFile = path.join(dir, "content/tours/faro/approvals.json");
  writeFileSync(approvalsFile, "{}\n");
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:approve", () => {
  it.each([[["faro"]], [["faro", "--yes"]], [[]]])(
    "refuses without a terminal, with the arguments %j",
    (args) => {
      const { status, stdout, stderr } = spawnSync(tsx, [script, ...args], {
        cwd: dir,
        encoding: "utf8",
        input: "si\nsi\nsi\n",
      });
      expect(status).toBe(1);
      expect(stdout).toBe("");
      expect(stderr).toContain("terminal interactiva");
      expect(readFileSync(approvalsFile, "utf8")).toBe("{}\n");
    },
  );
});
