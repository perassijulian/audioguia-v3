import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClaimsFile, Verdict } from "../lib/content/claims";
import { localDate } from "./local-date";

// Cada comando es un proceso nuevo, y hay pruebas que corren siete.
vi.setConfig({ testTimeout: 20_000 });

const repoRoot = path.resolve(import.meta.dirname, "..");
const tsx = path.join(repoRoot, "node_modules/.bin/tsx");
const script = path.join(repoRoot, "scripts/review-content.ts");
const ALL = ["tour", "01-faro", "02-muelle"];
const BACKED: Verdict = { status: "respaldado", note: "La fuente lo dice.", date: "2026-12-26" };

let dir: string;
let copiesDir: string;

const tourPath = (file: string) => path.join(dir, "content/tours/faro", file);
const read = (file: string) => readFileSync(tourPath(file), "utf8");
const readClaims = () => JSON.parse(read("claims.json")) as ClaimsFile;
const reviewed = () => Object.keys(readClaims().reviews);

const editClaims = (edit: (claims: ClaimsFile) => void) => {
  const claims = readClaims();
  edit(claims);
  writeFileSync(tourPath("claims.json"), `${JSON.stringify(claims, null, 2)}\n`);
};

const replaceIn = (file: string, from: string, to: string) => {
  const text = read(file);
  expect(text).toContain(from);
  writeFileSync(tourPath(file), text.replace(from, to));
};

const editFaro = () => replaceIn("points/01-faro.md", "1920", "1921");

const run = (...args: string[]) => {
  const { status, stdout, stderr } = spawnSync(tsx, [script, ...args], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, TMPDIR: copiesDir },
  });
  return { status, stdout, stderr };
};

/** Abre los sujetos y devuelve la carpeta que recibe el verificador. */
const open = (...subjects: string[]) => {
  const { status, stdout, stderr } = run("open", "faro", ...subjects);
  expect(stderr).toBe("");
  expect(status).toBe(0);
  return stdout.trim().split("\n").at(-1)!;
};

const backAll = () =>
  editClaims(({ claims, coordinates }) => {
    for (const entry of [...claims, ...Object.values(coordinates)]) entry.verdict = BACKED;
  });

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "review-"));
  copiesDir = path.join(dir, "copies");
  mkdirSync(copiesDir);
  cpSync(path.join(repoRoot, "lib/content/__fixtures_published__/tours"), path.join(dir, "content/tours"), {
    recursive: true,
  });
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("pnpm content:review open", () => {
  it("resets a point together with the tour, that sums it up, and says so", () => {
    const { stdout } = run("open", "faro", "01-faro");
    expect(stdout).toMatch(/^Sujetos: tour, 01-faro\n.*guion-\w+\n$/);
    const copy = stdout.trim().split("\n")[1];
    expect(JSON.parse(readFileSync(path.join(copy, "subjects.json"), "utf8"))).toEqual(["tour", "01-faro"]);
    const { claims, coordinates, reviews } = readClaims();
    expect(claims.map(({ verdict }) => verdict.status)).toEqual(["pendiente", "pendiente", "respaldado"]);
    expect(coordinates["01-faro"].verdict.status).toBe("pendiente");
    expect(coordinates["02-muelle"].verdict.status).toBe("respaldado");
    expect(Object.keys(reviews)).toEqual(["02-muelle"]);
  });

  it("does not reopen any point when only the tour is named", () => {
    expect(run("open", "faro", "tour").stdout).toMatch(/^Sujetos: tour\n/);
    expect(reviewed()).toEqual(["01-faro", "02-muelle"]);
  });

  it("takes the review away from a recorded point, and the tour can keep its own pass", () => {
    const copy = open("tour");
    open("01-faro");
    backAll();
    expect(run("record", "faro", copy, "tour").status).toBe(0);
    expect(run("status", "faro").stdout).toContain("Sin revisión vigente: 01-faro\n");
  });

  it("gives the verifier a copy without verdicts, reviews, approvals or stray files", () => {
    writeFileSync(tourPath("points/.notas.md"), "notas");
    const copy = open("01-faro");
    expect(readdirSync(copy).sort()).toEqual(["claims.json", "points", "subjects.json", "tour.json"]);
    expect(readdirSync(path.join(copy, "points")).sort()).toEqual(["01-faro.md", "02-muelle.md"]);
    const claims = readFileSync(path.join(copy, "claims.json"), "utf8");
    expect(claims).not.toMatch(/respaldado|"hash"/);
    expect(claims).toContain("El faro se prendió por primera vez en 1920.");
  });

  it.each([
    ["no subjects", []],
    ["a misspelled one", ["tour", "01-farro"]],
  ] as [string, string[]][])("does not write anything with %s", (_name, subjects) => {
    const before = read("claims.json");
    const { status, stderr } = run("open", "faro", ...subjects);
    expect(status).toBe(1);
    expect(stderr).toContain("Sujetos: tour, 01-faro, 02-muelle");
    expect(read("claims.json")).toBe(before);
    expect(readdirSync(copiesDir).filter((name) => name.startsWith("guion-"))).toEqual([]);
  });

  it.each(["claims", "coordinates"] as const)("works when claims.json has no %s", (key) => {
    const claims: Partial<ClaimsFile> = readClaims();
    delete claims[key];
    writeFileSync(tourPath("claims.json"), JSON.stringify(claims));
    expect(existsSync(open(...ALL))).toBe(true);
  });
});

describe("pnpm content:review record", () => {
  it("records the named subjects with today's date and leaves the approvals alone", () => {
    const { reviews } = readClaims();
    const approvals = read("approvals.json");
    const copy = open(...ALL);
    backAll();
    expect(run("record", "faro", copy, ...ALL)).toMatchObject({ status: 0, stderr: "" });
    expect(readClaims().reviews).toEqual(
      Object.fromEntries(ALL.map((id) => [id, { hash: reviews[id].hash, date: localDate() }])),
    );
    expect(read("approvals.json")).toBe(approvals);
  });

  it.each([
    ["the script", editFaro],
    ["the coordinates", () => {
      replaceIn("points/01-faro.md", "-68.304", "-68.3041");
      editClaims(({ coordinates }) => {
        coordinates["01-faro"].lng = -68.3041;
      });
    }],
    ["a source", () => editClaims(({ claims }) => {
      Object.assign(claims[1].sources[0], { class: "institucional" });
    })],
  ])("does not record a subject when %s changed after the verifier read it", (_name, change) => {
    const copy = open(...ALL);
    backAll();
    change();
    const { status, stderr } = run("record", "faro", copy, ...ALL);
    expect(status).toBe(1);
    expect(stderr).toContain("01-faro: is not what the verifier read");
    expect(reviewed()).toEqual(["tour", "02-muelle"]);
  });

  it("does not record a subject that the verifier was not asked to check", () => {
    editFaro();
    editClaims(({ reviews }) => {
      delete reviews["01-faro"];
    });
    const copy = open("tour", "02-muelle");
    backAll();
    const { status, stderr } = run("record", "faro", copy, ...ALL);
    expect(status).toBe(1);
    expect(stderr).toContain("01-faro: was not part of this verification");
    expect(reviewed().sort()).toEqual(["02-muelle", "tour"]);
  });

  it("takes each subject from the copy of its own round", () => {
    const first = open(...ALL);
    backAll();
    expect(run("record", "faro", first, "02-muelle").status).toBe(0);
    editFaro();
    const second = open("tour", "01-faro");
    backAll();
    expect(run("record", "faro", first, "01-faro").status).toBe(1);
    expect(run("record", "faro", second, "tour", "01-faro").status).toBe(0);
    expect(run("status", "faro").status).toBe(0);
  });

  it("records a tour without claims only when it is named", () => {
    editClaims((claims) => {
      claims.claims = claims.claims.filter(({ subject }) => subject !== "tour");
    });
    const copy = open(...ALL);
    backAll();
    expect(run("record", "faro", copy, "01-faro", "02-muelle").status).toBe(0);
    expect(reviewed()).toEqual(["01-faro", "02-muelle"]);
    expect(run("record", "faro", copy, "tour").status).toBe(0);
    expect(reviewed()).toContain("tour");
  });

  it.each([
    ["pendiente", { status: "pendiente" }],
    ["sin-respaldo", { status: "sin-respaldo", note: "No lo dice.", date: "2026-12-26" }],
  ] as [string, Verdict][])("does not record a subject with the verdict %s", (status, verdict) => {
    const copy = open(...ALL);
    backAll();
    editClaims(({ claims, coordinates }) => {
      claims[1].verdict = verdict;
      coordinates["02-muelle"].verdict = verdict;
    });
    const result = run("record", "faro", copy, ...ALL);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`1920." has the verdict "${status}"`);
    expect(result.stderr).toContain(`the coordinates have the verdict "${status}"`);
    expect(reviewed()).toEqual(["tour"]);
  });

  it("does not write anything with a misspelled subject or a folder that is not a copy", () => {
    const copy = open(...ALL);
    backAll();
    const before = read("claims.json");
    expect(run("record", "faro", copy, "tour", "01-farro").stderr).toContain("Sujetos: tour, 01-faro");
    expect(run("record", "faro", copy).status).toBe(1);
    expect(run("record", "faro", copiesDir, "tour").stderr).toContain("subjects.json");
    expect(read("claims.json")).toBe(before);
  });
});

describe("pnpm content:review status", () => {
  it("lists what has no current review and the approvals that expired", () => {
    expect(run("status", "faro")).toMatchObject({
      status: 0,
      stdout: "Sin revisión vigente: ninguno\nAprobaciones vencidas: ninguna\n",
    });
    editFaro();
    replaceIn("tour.json", "Recorrido del faro inventado", "Otro título");
    expect(run("status", "faro")).toMatchObject({
      status: 1,
      stdout: "Sin revisión vigente: tour, 01-faro\nAprobaciones vencidas: tour, 01-faro\n",
    });
  });
});

describe("pnpm content:review", () => {
  it("stops when the content has format problems", () => {
    editClaims(({ claims }) => {
      claims[0].subject = "09-nada";
    });
    const before = read("claims.json");
    const { status, stderr } = run("open", "faro", "tour");
    expect(status).toBe(1);
    expect(stderr).toContain('"09-nada" is not a point of this tour');
    expect(read("claims.json")).toBe(before);
  });

  it.each([[[]], [["faro"]], [["open", "otro", "tour"]], [["status", "faro", "tour"]]])(
    "refuses the arguments %j",
    (args) => {
      const { status, stderr } = run(...args);
      expect(status).toBe(1);
      expect(stderr).toContain("Uso: pnpm content:review");
    },
  );
});
