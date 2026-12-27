import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listTourSlugs, loadTour } from "./load";
import { validateTour } from "./validate";

const FIXTURES = path.join(import.meta.dirname, "__fixtures__");
const AUDIO_HASH = "0123abcd".repeat(8);

let root: string;
let contentDir: string;
let publicDir: string;

const tourPath = (file: string) => path.join(contentDir, "ok", file);

const editTour = async (changes: Record<string, unknown>) => {
  const tour = JSON.parse(await readFile(tourPath("tour.json"), "utf8"));
  await writeFile(tourPath("tour.json"), JSON.stringify({ ...tour, ...changes }));
};

const editPoint = async (id: string, from: string | RegExp, to: string) => {
  const file = tourPath(`points/${id}.md`);
  const text = await readFile(file, "utf8");
  const edited = text.replace(from, to);
  expect(edited).not.toBe(text);
  await writeFile(file, edited);
};

const sha256 = (content: string) => createHash("sha256").update(content).digest("hex");

const AUDIO_FILE = `audio/ok/01-uno.${sha256("wav").slice(0, 8)}.wav`;

const audioEntry = (changes: Record<string, unknown> = {}) => ({
  file: AUDIO_FILE,
  hash: AUDIO_HASH,
  fileHash: sha256("wav"),
  durationS: 20,
  voice: "test-tone",
  model: "none",
  settings: {},
  ...changes,
});

const writeAudio = (points: Record<string, unknown>) =>
  writeFile(tourPath("audio.json"), JSON.stringify({ points }));

const writePublicAudio = async (content: string) => {
  await mkdir(path.join(publicDir, "audio/ok"), { recursive: true });
  await writeFile(path.join(publicDir, AUDIO_FILE), content);
};

const check = async () => {
  const { tour, issues } = await loadTour("ok", contentDir);
  return { tour, issues: [...issues, ...(tour ? await validateTour(tour, { publicDir }) : [])] };
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "content-"));
  contentDir = path.join(root, "tours");
  publicDir = path.join(root, "public");
  await cp(FIXTURES, contentDir, { recursive: true });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(root, { recursive: true, force: true });
});

describe("draft tours", () => {
  it("valid draft has no issues", async () => {
    const { tour, issues } = await check();
    expect(issues).toEqual([]);
    expect(tour?.points.map((p) => p.id)).toEqual(["01-uno", "02-dos"]);
    expect(tour?.points[0].script).toBe("Guion del primer punto.");
    expect(tour?.audio).toEqual({});
  });

  it("sorts the points as tour.json says", async () => {
    await editTour({ order: ["02-dos", "01-uno"] });
    const { tour, issues } = await check();
    expect(issues).toEqual([]);
    expect(tour?.points.map((p) => p.id)).toEqual(["02-dos", "01-uno"]);
  });

  it("uses the default radius", async () => {
    await editPoint("01-uno", "radiusM: 35\n", "");
    const { tour, issues } = await check();
    expect(issues).toEqual([]);
    expect(tour?.points[0].radiusM).toBe(35);
  });

  it("accepts a draft with no points", async () => {
    await editTour({ order: [] });
    await rm(tourPath("points"), { recursive: true });
    expect((await check()).issues).toEqual([]);
  });

  it("accepts a point with no script", async () => {
    await editPoint("01-uno", "Guion del primer punto.", "");
    expect((await check()).issues).toEqual([]);
  });
});

describe("radii", () => {
  it("reports overlapping radii", async () => {
    await editPoint("02-dos", "-68.3060", "-68.3045");
    const { issues } = await check();
    expect(issues).toHaveLength(1);
    expect(issues[0].message).toContain("overlap");
    expect(issues[0].message).toContain("01-uno");
    expect(issues[0].message).toContain("02-dos");
  });

  it("reports radii that barely overlap", async () => {
    await editPoint("01-uno", "radiusM: 35", "radiusM: 64");
    await editPoint("02-dos", "radiusM: 35", "radiusM: 65");
    expect((await check()).issues).toEqual([
      expect.objectContaining({ message: expect.stringContaining("overlap") }),
    ]);
  });

  it("accepts radii that almost touch", async () => {
    await editPoint("01-uno", "radiusM: 35", "radiusM: 60");
    await editPoint("02-dos", "radiusM: 35", "radiusM: 60");
    expect((await check()).issues).toEqual([]);
  });

  it("reports an overlap between points that are not consecutive", async () => {
    await cp(tourPath("points/01-uno.md"), tourPath("points/03-tres.md"));
    await editPoint("03-tres", "-68.3040", "-68.3045");
    await editTour({ order: ["01-uno", "02-dos", "03-tres"] });
    expect((await check()).issues).toEqual([
      {
        tour: "ok",
        path: "points/03-tres.md",
        message: expect.stringMatching(/overlap.*01-uno.*03-tres/),
      },
    ]);
  });

  it("accepts the smallest and the largest radius", async () => {
    await editPoint("01-uno", "radiusM: 35", "radiusM: 15");
    await editPoint("02-dos", "radiusM: 35", "radiusM: 100");
    const { tour, issues } = await check();
    expect(issues).toEqual([]);
    expect(tour?.points.map((p) => p.radiusM)).toEqual([15, 100]);
  });
});

describe("order", () => {
  it("reports an id with no file", async () => {
    await editTour({ order: ["01-uno", "02-dos", "09-nada"] });
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "tour.json", message: expect.stringContaining("09-nada") },
    ]);
  });

  it("reports a point that is not in order", async () => {
    await cp(tourPath("points/02-dos.md"), tourPath("points/03-extra.md"));
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "points/03-extra.md", message: expect.stringContaining("03-extra") },
    ]);
  });

  it("reports a duplicate id once", async () => {
    await editTour({ order: ["01-uno", "02-dos", "01-uno"] });
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "tour.json", message: expect.stringMatching(/duplicate.*01-uno/) },
    ]);
  });
});

describe("malformed content", () => {
  it.each([
    ["lat", "lat: -54.8075", "lat: -95"],
    ["lat", "lat: -54.8075", "lat: 91"],
    ["lng", "lng: -68.3040", "lng: 181"],
    ["lng", "lng: -68.3040", "lng: -181"],
    ["radiusM", "radiusM: 35", "radiusM: 5"],
    ["radiusM", "radiusM: 35", "radiusM: 14"],
    ["radiusM", "radiusM: 35", "radiusM: 101"],
    ["title", "title: Uno\n", ""],
  ])("reports a wrong %s (%s -> %s)", async (field, from, to) => {
    await editPoint("01-uno", from, to);
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "points/01-uno.md", message: expect.stringContaining(field) },
    ]);
  });

  it("reports broken frontmatter every time it is loaded", async () => {
    await editPoint("01-uno", "title: Uno", "title: Uno: dos");
    const expected = [
      { tour: "ok", path: "points/01-uno.md", message: expect.stringContaining("frontmatter") },
    ];
    expect((await check()).issues).toEqual(expected);
    expect((await check()).issues).toEqual(expected);
  });

  it.each([
    "---js",
    "--- js",
    "---JS",
    "---javascript",
    "---JavaScript",
    "---\rjs",
    "\uFEFF---js",
    "---json",
    "---coffee",
  ])("rejects frontmatter opened with %j and does not run it", async (opening) => {
    vi.stubGlobal("frontmatterRan", false);
    await writeFile(
      tourPath("points/01-uno.md"),
      `${opening}\n(globalThis.frontmatterRan = true, { title: "Uno", summary: "S", lat: -54.8075, lng: -68.304 })\n---\nGuion.\n`,
    );
    const { issues } = await check();
    expect(globalThis).toHaveProperty("frontmatterRan", false);
    expect(issues).toEqual([
      {
        tour: "ok",
        path: "points/01-uno.md",
        message: expect.stringMatching(/^invalid frontmatter: .*YAML/),
      },
    ]);
  });

  it("accepts frontmatter marked as YAML", async () => {
    await editPoint("01-uno", /^---/, "---yaml");
    expect((await check()).issues).toEqual([]);
  });

  it.each(["tour.json", "audio.json", "points/01-uno.md"])(
    "reports %s when it is a folder",
    async (file) => {
      await rm(tourPath(file), { force: true });
      await mkdir(tourPath(file));
      expect((await check()).issues).toEqual([
        { tour: "ok", path: file, message: expect.stringContaining("EISDIR") },
      ]);
    },
  );

  it("reports points when it is a file", async () => {
    await rm(tourPath("points"), { recursive: true });
    await writeFile(tourPath("points"), "");
    await writeAudio({ "01-uno": audioEntry() });
    await writePublicAudio("wav");
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "points", message: expect.stringContaining("ENOTDIR") },
    ]);
  });

  it("reports a point that is a broken link", async () => {
    await rm(tourPath("points/01-uno.md"));
    await symlink(tourPath("nada.md"), tourPath("points/01-uno.md"));
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "points/01-uno.md", message: "file not found" },
    ]);
  });

  it("reports a bad point filename", async () => {
    await cp(tourPath("points/02-dos.md"), tourPath("points/uno.md"));
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "points/uno.md", message: expect.stringContaining("uno.md") },
    ]);
  });

  it("reports invalid JSON in tour.json without throwing", async () => {
    await writeFile(tourPath("tour.json"), "{ roto");
    const { tour, issues } = await check();
    expect(tour).toBeNull();
    expect(issues).toEqual([expect.objectContaining({ tour: "ok", path: "tour.json" })]);
  });

  it("reports a missing tour.json", async () => {
    await rm(tourPath("tour.json"));
    const { tour, issues } = await check();
    expect(tour).toBeNull();
    expect(issues).toEqual([expect.objectContaining({ tour: "ok", path: "tour.json" })]);
  });

  it("reports an unknown status", async () => {
    await editTour({ status: "listo" });
    const { tour, issues } = await check();
    expect(tour).toBeNull();
    expect(issues).toEqual([
      { tour: "ok", path: "tour.json", message: expect.stringContaining("status") },
    ]);
  });

  it.each(["city", "country"])("needs the %s", async (field) => {
    for (const value of [undefined, " "]) {
      await editTour({ [field]: value });
      const { tour, issues } = await check();
      expect(tour).toBeNull();
      expect(issues).toEqual([
        { tour: "ok", path: "tour.json", message: expect.stringMatching(`^${field}: `) },
      ]);
    }
  });
});

describe("audio", () => {
  it("accepts an audio file that exists", async () => {
    await writeAudio({ "01-uno": audioEntry() });
    await writePublicAudio("wav");
    const { tour, issues } = await check();
    expect(issues).toEqual([]);
    expect(tour?.audio["01-uno"].durationS).toBe(20);
  });

  it("reports a missing audio file", async () => {
    await writeAudio({ "01-uno": audioEntry() });
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "audio.json", message: expect.stringContaining(AUDIO_FILE) },
    ]);
  });

  it("reports an empty audio file", async () => {
    await writeAudio({ "01-uno": audioEntry() });
    await writePublicAudio("");
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "audio.json", message: expect.stringContaining(AUDIO_FILE) },
    ]);
  });

  it("reports a file replaced under the same name", async () => {
    await writeAudio({ "01-uno": audioEntry() });
    await writePublicAudio("otro audio");
    expect((await check()).issues).toEqual([
      {
        tour: "ok",
        path: "audio.json",
        message: `01-uno: ${AUDIO_FILE} is not the file that was generated, its content changed`,
      },
    ]);
  });

  it("needs the hash of the file", async () => {
    await writeAudio({ "01-uno": audioEntry({ fileHash: undefined }) });
    expect((await check()).issues).toEqual([
      { tour: "ok", path: "audio.json", message: expect.stringContaining("01-uno.fileHash") },
    ]);
  });

  it("reports audio for an unknown point", async () => {
    await writeAudio({ "09-nada": audioEntry({ file: "audio/ok/09-nada.0123abcd.wav" }) });
    const { issues } = await check();
    expect(issues[0]).toEqual({
      tour: "ok",
      path: "audio.json",
      message: expect.stringContaining("09-nada"),
    });
  });

  // El último lleva el hash de lo que se pidió, y no el del archivo.
  it.each([
    AUDIO_FILE.replace("01-uno", "02-dos"),
    AUDIO_FILE.replace("/ok/", "/otro/"),
    "audio/ok/01-uno.wav",
    "audio/ok/01-uno.0123abcd.wav",
  ])(
    "reports %s as a wrong file name for 01-uno",
    async (file) => {
      await writeAudio({ "01-uno": audioEntry({ file }) });
      const { issues } = await check();
      expect(issues[0]).toEqual({
        tour: "ok",
        path: "audio.json",
        message: expect.stringContaining(file),
      });
    },
  );
});

describe("listTourSlugs", () => {
  it("lists the tour folders in order and skips loose files", async () => {
    await mkdir(path.join(contentDir, "abc"));
    await writeFile(path.join(contentDir, "notas.txt"), "");
    expect(await listTourSlugs(contentDir)).toEqual(["abc", "ok"]);
  });
});
