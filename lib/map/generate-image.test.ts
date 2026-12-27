import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadTour } from "../content/load";
import { validateTour } from "../content/validate";
import { type DrawBackground, runGenerateMapImage } from "./generate-image";
import { VIEW } from "./route-drawing";

const FIXTURE = path.join(import.meta.dirname, "../content/__fixtures__");

let root: string;
let output: string;

const at = (file: string) => path.join(root, "content/tours/ok", file);
const IMAGE = "public/images/ok/map.webp";
const saved = (file: string) => readFile(path.join(root, file), "utf8").catch(() => null);

const drawBackground = vi.fn<DrawBackground>();

const run = (args = ["ok"], env: Record<string, string> = {}) =>
  runGenerateMapImage(args, {
    root,
    env,
    print: (text) => (output += `${text}\n`),
    printError: (text) => (output += `${text}\n`),
    drawBackground,
  });

const problems = async () => {
  const { tour, issues } = await loadTour("ok", path.join(root, "content/tours"));
  return [...issues, ...(await validateTour(tour!, { publicDir: path.join(root, "public") }))];
};

const movePoint = async () => {
  const file = at("points/02-dos.md");
  const text = await readFile(file, "utf8");
  await writeFile(file, text.replace("-68.3060", "-68.3070"));
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "map-image-"));
  output = "";
  await cp(FIXTURE, path.join(root, "content/tours"), { recursive: true });
  drawBackground.mockReset();
  drawBackground.mockResolvedValue(Buffer.from("el mapa"));
});

afterEach(() => rm(root, { recursive: true, force: true }));

it("draws the city once, framed in the walk, and saves a current image", async () => {
  expect(await run()).toBe(0);
  expect(drawBackground).toHaveBeenCalledTimes(1);
  const [{ center, zoom }] = drawBackground.mock.calls[0];
  expect(center.lat).toBeCloseTo(-54.8075);
  expect(center.lng).toBeCloseTo(-68.305);
  // Two points at 128 m would fit closer.
  expect(zoom).toBe(VIEW.maxZoom);

  expect(await saved(IMAGE)).toBe("el mapa");
  expect(await problems()).toEqual([]);
  expect(output).toContain(IMAGE);
});

it("does not ask again while the walk is the same", async () => {
  await run();
  expect(await run()).toBe(0);
  expect(drawBackground).toHaveBeenCalledTimes(1);
  expect(output).toContain("borrá content/tours/ok/map.json");
});

it.each([
  { name: "a point moves", change: movePoint },
  { name: "the image is missing", change: () => rm(path.join(root, IMAGE)) },
  { name: "the image is another", change: () => writeFile(path.join(root, IMAGE), "otra") },
  { name: "map.json is broken", change: () => writeFile(at("map.json"), "{ roto") },
])("draws again when $name", async ({ change }) => {
  await run();
  await change();
  expect(await run()).toBe(0);
  expect(drawBackground).toHaveBeenCalledTimes(2);
  expect(await problems()).toEqual([]);
});

it("keeps what was saved when it cannot draw", async () => {
  await run();
  const before = await saved("content/tours/ok/map.json");
  await movePoint();
  drawBackground.mockRejectedValue(new Error("no hubo respuesta"));
  expect(await run()).toBe(1);
  expect(await saved("content/tours/ok/map.json")).toBe(before);
  expect(await saved(IMAGE)).toBe("el mapa");
  expect(output).toContain("No se guardó nada: no hubo respuesta");
});

it("does not draw from CI", async () => {
  expect(await run(["ok"], { CI: "true" })).toBe(1);
  expect(drawBackground).not.toHaveBeenCalled();
});

it.each([[[]], [["otro"]], [["ok", "--algo"]]])("explains its use with %j", async (args) => {
  expect(await run(args)).toBe(1);
  expect(output).toContain("Uso: pnpm content:map <slug>");
  expect(drawBackground).not.toHaveBeenCalled();
});

it("asks for a current route first", async () => {
  const route = {
    points: [
      { lat: -54.8075, lng: -68.304 },
      { lat: -54.8075, lng: -68.306 },
    ],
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
  await writeFile(at("route.json"), JSON.stringify(route));
  await movePoint();
  expect(await run()).toBe(1);
  expect(output).toContain("pnpm content:route ok");
  expect(drawBackground).not.toHaveBeenCalled();
});

it("needs at least one point", async () => {
  const tour = JSON.parse(await readFile(at("tour.json"), "utf8"));
  await writeFile(at("tour.json"), JSON.stringify({ ...tour, order: [] }));
  await rm(at("points"), { recursive: true });
  expect(await run()).toBe(1);
  expect(output).toContain("al menos un punto");
});
