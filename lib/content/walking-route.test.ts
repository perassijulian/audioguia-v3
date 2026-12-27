import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadTour } from "./load";
import { validateTour } from "./validate";
import { currentRoute, pathLines, walkingRouteSchema } from "./walking-route";

const uno = { lat: -54.8075, lng: -68.304 };
const dos = { lat: -54.8075, lng: -68.306 };
const tres = { lat: -54.8065, lng: -68.306 };

// El camino pasa unos 11 m al norte de los puntos.
const legUnoDos = {
  distanceM: 128,
  path: [
    [-54.8074, -68.304],
    [-54.8074, -68.305],
    [-54.8074, -68.306],
  ],
};
const route = walkingRouteSchema.parse({ points: [uno, dos], legs: [legUnoDos] });

describe("walkingRouteSchema", () => {
  const withLeg = (changes: object) => ({
    points: [uno, dos],
    legs: [{ ...legUnoDos, ...changes }],
  });

  it.each([
    { name: "without legs", data: { points: [uno, dos], legs: [] } },
    {
      name: "with a leg for each point",
      data: { points: [uno, dos], legs: [legUnoDos, legUnoDos] },
    },
    { name: "with an empty path", data: withLeg({ path: [] }) },
    { name: "with a path of one vertex", data: withLeg({ path: legUnoDos.path.slice(0, 1) }) },
    { name: "with a distance of 0", data: withLeg({ distanceM: 0 }) },
    { name: "much shorter than its path", data: withLeg({ distanceM: 60 }) },
    { name: "much longer than its path", data: withLeg({ distanceM: 5000 }) },
    {
      name: "that ends far from its point",
      data: withLeg({
        distanceM: 6,
        path: [
          [-54.8074, -68.304],
          [-54.8074, -68.3041],
        ],
      }),
    },
    {
      name: "of many kilometers",
      data: {
        points: [uno, { lat: -54.6, lng: -68.304 }],
        legs: [
          {
            distanceM: 23_073,
            path: [
              [-54.8075, -68.304],
              [-54.6, -68.304],
            ],
          },
        ],
      },
    },
    { name: "with other fields", data: { ...withLeg({}), extra: true } },
  ])("rejects a route $name", ({ data }) => {
    expect(walkingRouteSchema.safeParse(data).success).toBe(false);
  });
});

describe("currentRoute", () => {
  it("is the saved one while the points are the same", () => {
    expect(currentRoute({ points: [uno, dos], route })).toBe(route);
  });

  it.each([
    { name: "moves", points: [uno, { ...dos, lng: -68.30601 }] },
    { name: "changes order", points: [dos, uno] },
    { name: "is added", points: [uno, dos, tres] },
    { name: "is removed", points: [uno] },
  ])("is none when a point $name", ({ points }) => {
    expect(currentRoute({ points, route })).toBeNull();
  });
});

describe("pathLines", () => {
  it("reaches every point, although the path passes a few meters away", () => {
    expect(pathLines({ points: [uno, dos], route })).toEqual([
      [[uno.lat, uno.lng], ...legUnoDos.path, [dos.lat, dos.lng]],
    ]);
  });

  it.each([
    { name: "without a route", route: null },
    { name: "with a stale one", route },
  ])("joins the points in a straight line $name", ({ route: saved }) => {
    expect(pathLines({ points: [uno, dos, tres], route: saved })).toEqual([
      [
        [uno.lat, uno.lng],
        [dos.lat, dos.lng],
        [tres.lat, tres.lng],
      ],
    ]);
  });

  it("has no line with a single point", () => {
    expect(pathLines({ points: [uno], route: null })).toEqual([]);
  });

  it("draws once what is walked twice, in any direction", () => {
    const back = walkingRouteSchema.parse({
      points: [uno, dos, tres],
      legs: [
        legUnoDos,
        {
          distanceM: 239,
          path: [
            [-54.8074, -68.306],
            [-54.8074, -68.305],
            [-54.8065, -68.305],
            [-54.8065, -68.306],
          ],
        },
      ],
    });
    expect(pathLines({ points: [uno, dos, tres], route: back })).toEqual([
      [[uno.lat, uno.lng], ...legUnoDos.path, [dos.lat, dos.lng]],
      [
        [-54.8074, -68.305],
        [-54.8065, -68.305],
        [-54.8065, -68.306],
      ],
    ]);
  });
});

describe("route.json", () => {
  let contentDir: string;

  const write = (data: unknown) =>
    writeFile(path.join(contentDir, "ok/route.json"), JSON.stringify(data));
  const check = async () => {
    const { tour, issues } = await loadTour("ok", contentDir);
    const all = [...issues, ...(await validateTour(tour!, { publicDir: contentDir }))];
    return { tour, problems: all.map(({ path: file, message }) => `${file}: ${message}`) };
  };

  beforeEach(async () => {
    contentDir = await mkdtemp(path.join(tmpdir(), "route-"));
    await cp(path.join(import.meta.dirname, "__fixtures__"), contentDir, { recursive: true });
  });

  afterEach(() => rm(contentDir, { recursive: true, force: true }));

  it("is not needed in a draft", async () => {
    const { tour, problems } = await check();
    expect(problems).toEqual([]);
    expect(tour?.route).toBeNull();
  });

  it("is loaded with the tour", async () => {
    await write(route);
    const { tour, problems } = await check();
    expect(problems).toEqual([]);
    expect(tour?.route).toEqual(route);
  });

  it("is stale when the points it was made with are others", async () => {
    await write({ ...route, points: [uno, { ...dos, lng: -68.3061 }] });
    expect((await check()).problems).toEqual([
      "route.json: the walking route is stale, the points moved or changed order: run pnpm content:route ok",
    ]);
  });

  it("is checked when it is loaded", async () => {
    await write({ ...route, legs: [] });
    const { tour, problems } = await check();
    expect(problems).toEqual(["route.json: legs: must be one less than the points"]);
    expect(tour?.route).toBeNull();
  });
});
