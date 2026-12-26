import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/tasks.ts");

let dir: string;

const writeTask = (file: string, front: string) =>
  writeFileSync(path.join(dir, "tasks", file), `---\n${front}\n---\n`);

const run = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(tsx, [script, ...args], { cwd: dir, encoding: "utf8" });
  return { status, stdout, stderr };
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "board-"));
  mkdirSync(path.join(dir, "tasks"));
  writeTask("001-a.md", 'id: "001"\ntitle: Primera\nstatus: done\ndepends_on: []');
  writeTask("002-b.md", 'id: "002"\ntitle: Segunda\nstatus: todo\ndepends_on: ["001"]');
  writeTask("003-c.md", 'id: "003"\ntitle: Tercera\nstatus: todo\ndepends_on: ["002"]');
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm tasks", () => {
  it("prints the board", () => {
    const { status, stdout } = run();
    expect(status).toBe(0);
    expect(stdout).toContain("Primera");
    expect(stdout).toContain("Tercera");
  });

  it("--ready lists only the tasks that can be taken", () => {
    const { status, stdout } = run("--ready");
    expect(status).toBe(0);
    expect(stdout).toContain("002");
    expect(stdout).not.toContain("001");
    expect(stdout).not.toContain("003");
  });

  it("--check exits with 0 on a valid board", () => {
    expect(run("--check").status).toBe(0);
  });

  it("--check reports every broken file and exits with 1", () => {
    writeTask("004-d.md", 'id: "004"\ntitle: Con: dos puntos\nstatus: todo\ndepends_on: []');
    writeTask("005-e.md", 'id: "005"\ntitle: Quinta\nstatus: todo\ndepends_on: [1]');
    writeTask("006-f.md", 'id: "006"\ntitle: Sexta\nstatus: todo\ndepends_on: ["099"]');
    const { status, stderr } = run("--check");
    expect(status).toBe(1);
    expect(stderr).toContain("004-d.md");
    expect(stderr).toMatch(/005-e\.md.*depends_on/);
    expect(stderr).toContain("099");
  });

  it("--ready refuses to answer on a broken board", () => {
    writeTask("004-d.md", 'id: "004"\ntitle: Cuarta\nstatus: wip\ndepends_on: []');
    const { status, stdout, stderr } = run("--ready");
    expect(status).toBe(1);
    expect(stdout).toBe("");
    expect(stderr).toContain("004-d.md");
  });

  it("rejects an unknown option", () => {
    const { status, stderr } = run("--chek");
    expect(status).toBe(1);
    expect(stderr).toContain("--chek");
  });
});
