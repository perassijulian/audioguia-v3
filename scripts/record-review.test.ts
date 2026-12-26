import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ClaimsFile } from "../lib/content/claims";

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/record-review.ts");

let dir: string;

const tourPath = (file: string) => path.join(dir, "content/tours/faro", file);
const read = (file: string) => readFileSync(tourPath(file), "utf8");
const readClaims = () => JSON.parse(read("claims.json")) as ClaimsFile;

const editClaims = (edit: (claims: ClaimsFile) => void) => {
  const claims = readClaims();
  edit(claims);
  writeFileSync(tourPath("claims.json"), `${JSON.stringify(claims, null, 2)}\n`);
};

const editScript = () =>
  writeFileSync(tourPath("points/01-faro.md"), read("points/01-faro.md").replace("1920", "1921"));

const run = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(tsx, [script, ...args], { cwd: dir, encoding: "utf8" });
  return { status, stdout, stderr };
};

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "review-"));
  cpSync(path.join(repoRoot, "lib/content/__fixtures_published__/tours"), path.join(dir, "content/tours"), {
    recursive: true,
  });
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:review", () => {
  it("records the review of every verified subject and leaves the approvals alone", () => {
    const { reviews } = readClaims();
    const approvals = read("approvals.json");
    editClaims((claims) => {
      claims.reviews = {};
    });
    expect(run("faro")).toMatchObject({ status: 0, stderr: "" });
    const hashes = Object.entries(readClaims().reviews).map(([id, { hash }]) => [id, hash]);
    expect(hashes).toEqual(Object.entries(reviews).map(([id, { hash }]) => [id, hash]));
    expect(read("approvals.json")).toBe(approvals);
  });

  it.each([
    ["pendiente", { status: "pendiente" }],
    ["sin-respaldo", { status: "sin-respaldo", note: "No lo dice.", date: "2026-12-26" }],
  ] as const)("does not record a point with the verdict %s, only the others", (status, verdict) => {
    editClaims((claims) => {
      claims.reviews = {};
      claims.claims.find(({ subject }) => subject === "01-faro")!.verdict = verdict;
    });
    const result = run("faro");
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`has the verdict "${status}"`);
    expect(Object.keys(readClaims().reviews)).toEqual(["tour", "02-muelle"]);
  });

  it("does not record a point whose coordinates are pending", () => {
    editClaims((claims) => {
      claims.reviews = {};
      claims.coordinates["01-faro"].verdict = { status: "pendiente" };
    });
    expect(run("faro").status).toBe(1);
    expect(Object.keys(readClaims().reviews)).toEqual(["tour", "02-muelle"]);
  });

  it("does not record the tour when one of its claims is pending", () => {
    editClaims((claims) => {
      claims.reviews = {};
      claims.claims.find(({ subject }) => subject === "tour")!.verdict = { status: "pendiente" };
    });
    expect(run("faro").status).toBe(1);
    expect(Object.keys(readClaims().reviews)).toEqual(["01-faro", "02-muelle"]);
  });

  it("does not renew a review that expired: the text was not read again", () => {
    editScript();
    const before = read("claims.json");
    const { status, stderr } = run("faro");
    expect(status).toBe(1);
    expect(stderr).toContain("01-faro: changed after it was verified");
    expect(read("claims.json")).toBe(before);
  });

  it("keeps the date of a review that is still current", () => {
    editClaims((claims) => {
      claims.reviews.tour.date = "2026-01-01";
      delete claims.reviews["01-faro"];
    });
    expect(run("faro").status).toBe(0);
    expect(readClaims().reviews.tour.date).toBe("2026-01-01");
  });

  it("names the approvals that expired", () => {
    editScript();
    editClaims((claims) => {
      delete claims.reviews["01-faro"];
    });
    const { status, stdout } = run("faro");
    expect(status).toBe(0);
    expect(stdout).toMatch(/^Aprobaciones vencidas: 01-faro$/m);
  });

  it("does not write anything when the content has format problems", () => {
    editClaims((claims) => {
      claims.reviews = {};
      claims.claims[0].subject = "09-nada";
    });
    const before = read("claims.json");
    const { status, stderr } = run("faro");
    expect(status).toBe(1);
    expect(stderr).toContain('"09-nada" is not a point of this tour');
    expect(read("claims.json")).toBe(before);
  });

  it.each([[[]], [["otro"]], [["faro", "--force"]]])("refuses the arguments %j", (args) => {
    const { status, stderr } = run(...args);
    expect(status).toBe(1);
    expect(stderr).toContain("Uso: pnpm content:review <slug>");
  });
});
