import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fileHash } from "./hashes";
import { loadTour } from "./load";
import { mapImageHash, mapImagePath, walkOf } from "./map-image";
import type { Tour } from "./schema";
import { validateTour } from "./validate";

const IMAGE = "la imagen";

let root: string;
let contentDir: string;

const load = async () => (await loadTour("ok", contentDir)).tour!;
const problems = async () => {
  const { tour, issues } = await loadTour("ok", contentDir);
  const all = [...issues, ...(await validateTour(tour!, { publicDir: root }))];
  return all.map(({ path: file, message }) => `${file}: ${message}`);
};
const save = (data: unknown) =>
  writeFile(path.join(contentDir, "ok/map.json"), JSON.stringify(data));
const saveCurrent = async (changes: object = {}) =>
  save({
    madeWith: mapImageHash(walkOf(await load())),
    fileHash: fileHash(Buffer.from(IMAGE)),
    ...changes,
  });

const imageFile = () => path.join(root, mapImagePath("ok"));

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "map-image-"));
  contentDir = path.join(root, "content");
  await cp(path.join(import.meta.dirname, "__fixtures__"), contentDir, { recursive: true });
  await mkdir(path.dirname(imageFile()), { recursive: true });
  await writeFile(imageFile(), IMAGE);
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe("map.json", () => {
  it("is not needed in a draft", async () => {
    expect(await problems()).toEqual([]);
    expect((await load()).mapImage).toBeNull();
  });

  it("is loaded with the tour, and valid while the walk is the same", async () => {
    await saveCurrent();
    expect(await problems()).toEqual([]);
    expect((await load()).mapImage).not.toBeNull();
  });

  it("is checked when it is loaded", async () => {
    await saveCurrent({ madeWith: "abc" });
    expect(await problems()).toEqual([expect.stringMatching(/^map\.json: madeWith: /)]);
  });

  const STALE =
    "map.json: the image of the walk is stale, the points or the route changed: run pnpm content:map ok";

  it("is stale when a point moves", async () => {
    await saveCurrent();
    await writeFile(
      path.join(contentDir, "ok/points/02-dos.md"),
      "---\ntitle: Dos\nsummary: Dos.\nlat: -54.8075\nlng: -68.3061\n---\n\nTexto.\n",
    );
    expect(await problems()).toEqual([STALE]);
  });

  it("is stale when the walking route appears", async () => {
    await saveCurrent();
    const points = (await load()).points.map(({ lat, lng }) => ({ lat, lng }));
    const route: Tour["route"] = {
      points,
      walkways: [],
      legs: [
        {
          distanceM: 128,
          path: [
            [-54.8074, -68.304],
            [-54.8074, -68.306],
          ],
        },
      ],
    };
    await writeFile(path.join(contentDir, "ok/route.json"), JSON.stringify(route));
    expect(await problems()).toEqual([STALE]);
  });

  it("can be deleted with its image in a draft, when it is stale", async () => {
    await saveCurrent();
    await rm(path.join(contentDir, "ok/map.json"));
    await rm(imageFile());
    expect(await problems()).toEqual([]);
  });

  it("needs its file", async () => {
    await saveCurrent();
    await rm(imageFile());
    expect(await problems()).toEqual([
      "map.json: images/ok/map.webp is missing or empty in public/",
    ]);
  });

  it("needs the file that was generated with it", async () => {
    await saveCurrent();
    await writeFile(imageFile(), "otra imagen");
    expect(await problems()).toEqual([
      "map.json: images/ok/map.webp is not the file that was generated, its content changed",
    ]);
  });
});
