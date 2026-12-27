import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadTour } from "../content/load";
import { runGenerateRoute } from "./generate";

const FIXTURE = path.join(import.meta.dirname, "../content/__fixtures__");

let root: string;
let output: string;

const at = (file: string) => path.join(root, "content/tours/ok", file);
const saved = () => readFile(at("route.json"), "utf8").catch(() => null);

// [lng, lat], con más decimales de los que se guardan.
const START = [-68.3040001, -54.8074012];
const MIDDLE = [-68.305, -54.8074];
const END = [-68.306, -54.8074];

const answer = (leg: object = {}, changes: object = {}) => ({
  code: "Ok",
  routes: [
    {
      legs: [
        {
          distance: 128.4,
          steps: [
            { geometry: { coordinates: [START, MIDDLE] } },
            { geometry: { coordinates: [MIDDLE, END] } },
            { geometry: { coordinates: [END, END] } },
          ],
          ...leg,
        },
      ],
    },
  ],
  ...changes,
});

const fetchFn = vi.fn<typeof fetch>();

const run = (args = ["ok"], env: Record<string, string> = {}) =>
  runGenerateRoute(args, {
    root,
    env,
    print: (text) => (output += `${text}\n`),
    printError: (text) => (output += `${text}\n`),
    fetchFn,
  });

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "route-"));
  output = "";
  await cp(FIXTURE, path.join(root, "content/tours"), { recursive: true });
  fetchFn.mockReset();
  fetchFn.mockImplementation(async () => Response.json(answer()));
});

afterEach(() => rm(root, { recursive: true, force: true }));

it("asks once for the walk between the points, in order, and saves it", async () => {
  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const [url, init] = fetchFn.mock.calls[0];
  expect(String(url)).toContain("/route/v1/foot/-68.304,-54.8075;-68.306,-54.8075?");
  expect(new Headers(init?.headers).get("user-agent")).toMatch(/^[\w-]+\/[\d.]+$/);

  const { tour, issues } = await loadTour("ok", path.join(root, "content/tours"));
  expect(issues).toEqual([]);
  expect(tour?.route).toEqual({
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
          [-54.8074, -68.305],
          [-54.8074, -68.306],
        ],
      },
    ],
  });
});

it("shows what a person needs to review", async () => {
  await run();
  expect(output).toContain("- 01-uno a 02-dos: 128 m a pie, 128 m en recta");
  expect(output).toContain("Total: 128 m a pie, 128 m en recta");
  expect(output).toContain("- 01-uno: el camino queda a 11 m");
  expect(output).toContain("- 02-dos: el camino queda a 11 m");
});

it("does not ask again while the points are the same", async () => {
  await run();
  const before = await saved();
  output = "";
  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(await saved()).toBe(before);
  expect(output).toContain("- 01-uno a 02-dos: 128 m a pie");
  expect(output).toContain("borrá content/tours/ok/route.json");
});

it("replaces a stale route", async () => {
  await run();
  const data = JSON.parse((await saved())!);
  data.points[0].lng = -68.3041;
  await writeFile(at("route.json"), JSON.stringify(data));
  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(JSON.parse((await saved())!).points[0].lng).toBe(-68.304);
});

const WALKWAY = {
  from: "01-uno",
  to: "02-dos",
  path: [
    [-54.8073, -68.3045],
    [-54.8072, -68.305],
    [-54.8073, -68.3055],
  ],
  reason: "El mapa lo da por cerrado.",
  confirmedBy: "Ana",
  confirmedOn: "2026-12-27",
};
const declare = (changes: object = {}) =>
  writeFile(at("walkways.json"), JSON.stringify({ walkways: [{ ...WALKWAY, ...changes }] }));

const straightLeg = (from: number[], to: number[], distance: number) => ({
  distance,
  steps: [{ geometry: { coordinates: [from, to] } }],
});
// Hasta el inicio del paso, la vuelta que da el servicio para esquivarlo, y desde el fin.
const aroundWalkway = (start = [-68.3045, -54.8074], end = [-68.3055, -54.8074]) => ({
  code: "Ok",
  routes: [
    {
      legs: [
        straightLeg(START, start, 32),
        straightLeg(start, [-68.3, -54.8], 9000),
        straightLeg(end, END, 32),
      ],
    },
  ],
});

it("goes through a confirmed walkway, still with a single request", async () => {
  await declare();
  fetchFn.mockImplementation(async () => Response.json(aroundWalkway()));
  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(String(fetchFn.mock.calls[0][0])).toContain(
    "/foot/-68.304,-54.8075;-68.3045,-54.8073;-68.3055,-54.8073;-68.306,-54.8075?",
  );

  const { tour, issues } = await loadTour("ok", path.join(root, "content/tours"));
  expect(issues).toEqual([]);
  expect(tour?.route?.walkways).toEqual([{ from: WALKWAY.from, path: WALKWAY.path }]);
  expect(tour?.route?.legs).toHaveLength(1);
  const [leg] = tour!.route!.legs;
  expect(leg.path).toEqual([
    [-54.8074, -68.304],
    [-54.8074, -68.3045],
    ...WALKWAY.path,
    [-54.8074, -68.3055],
    [-54.8074, -68.306],
  ]);
  // 32 m + 11 m hasta el paso + 68 m del paso + 11 m + 32 m.
  expect(leg.distanceM).toBe(154);
  expect(output).toMatch(/01-uno a 02-dos: 154 m a pie.*paso confirmado por Ana el 2026-12-27/);
});

it("puts each walkway in its leg, and the legs without one stay as they came", async () => {
  // Cuatro puntos hacia el oeste, cada 0,002 grados. Los dos primeros tramos tienen un paso.
  const names = ["01-uno", "02-dos", "03-tres", "04-cuatro"];
  const lngs = [-68.304, -68.306, -68.308, -68.31];
  const dos = await readFile(at("points/02-dos.md"), "utf8");
  await writeFile(at("points/03-tres.md"), dos.replace("-68.3060", "-68.308"));
  await writeFile(at("points/04-cuatro.md"), dos.replace("-68.3060", "-68.31"));
  const file = JSON.parse(await readFile(at("tour.json"), "utf8"));
  await writeFile(at("tour.json"), JSON.stringify({ ...file, order: names }));
  const trace = (start: number, end: number) => [
    [-54.8074, start],
    [-54.8073, (start + end) / 2],
    [-54.8074, end],
  ];
  const walkways = [
    { ...WALKWAY, path: trace(-68.3045, -68.3055) },
    { ...WALKWAY, from: "02-dos", to: "03-tres", path: trace(-68.3065, -68.3075) },
  ];
  await writeFile(at("walkways.json"), JSON.stringify({ walkways }));

  const stops = [-68.304, -68.3045, -68.3055, -68.306, -68.3065, -68.3075, -68.308, -68.31];
  // Cada tramo tiene su distancia, y los que se descartan, una que se nota.
  const distances = [31, 9000, 32, 33, 9001, 34, 129];
  const legs = distances.map((distance, i) =>
    straightLeg([stops[i], -54.8074], [stops[i + 1], -54.8074], distance),
  );
  fetchFn.mockImplementation(async () => Response.json({ code: "Ok", routes: [{ legs }] }));

  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(1);
  const { tour } = await loadTour("ok", path.join(root, "content/tours"));
  const on = (lng: number) => [-54.8074, lng];
  // El servicio llega justo a cada punta del paso, que queda repetida.
  const walkwayBetween = (start: number, end: number) => [
    on(start),
    ...trace(start, end),
    on(end),
  ];
  // Cada paso mide 68 m.
  expect(tour?.route?.legs).toEqual([
    { distanceM: 131, path: [on(lngs[0]), ...walkwayBetween(-68.3045, -68.3055), on(lngs[1])] },
    { distanceM: 135, path: [on(lngs[1]), ...walkwayBetween(-68.3065, -68.3075), on(lngs[2])] },
    { distanceM: 129, path: [on(lngs[2]), on(lngs[3])] },
  ]);
});

it("asks again when a walkway is declared", async () => {
  await run();
  await declare();
  fetchFn.mockImplementation(async () => Response.json(aroundWalkway()));
  expect(await run()).toBe(0);
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

it.each([
  { name: "start", answered: aroundWalkway([-68.3045, -54.8077]) },
  { name: "end", answered: aroundWalkway(undefined, [-68.3055, -54.8077]) },
])("saves nothing when no path reaches the $name of the walkway", async ({ answered }) => {
  await declare();
  fetchFn.mockImplementation(async () => Response.json(answered));
  expect(await run()).toBe(1);
  expect(await saved()).toBeNull();
  expect(output).toMatch(/No se guardó nada: .*01-uno.* a 44 m/);
});

it("saves nothing when the service does not answer every stop", async () => {
  await declare();
  expect(await run()).toBe(1);
  expect(await saved()).toBeNull();
});

it("replaces a broken file", async () => {
  await writeFile(at("route.json"), "{ roto");
  expect(await run()).toBe(0);
  expect(JSON.parse((await saved())!).legs).toHaveLength(1);
});

it.each<{ name: string; response: () => Response }>([
  {
    name: "no route",
    response: () => Response.json({ code: "NoRoute", message: "Impossible" }, { status: 400 }),
  },
  { name: "an empty list", response: () => Response.json(answer({}, { routes: [] })) },
  { name: "no legs", response: () => Response.json(answer({}, { routes: [{ legs: [] }] })) },
  { name: "an absurd distance", response: () => Response.json(answer({ distance: 90_000 })) },
  { name: "no distance", response: () => Response.json(answer({ distance: 0 })) },
  { name: "an empty path", response: () => Response.json(answer({ steps: [] })) },
  { name: "something else", response: () => new Response("<html>") },
  { name: "a server error", response: () => new Response("", { status: 503 }) },
])("keeps what was saved when the service answers $name", async ({ response }) => {
  await writeFile(at("route.json"), "lo de antes");
  fetchFn.mockImplementation(async () => response());
  expect(await run()).toBe(1);
  expect(await saved()).toBe("lo de antes");
  expect(output).toContain("No se guardó nada");
});

it("explains a network failure without its details", async () => {
  fetchFn.mockRejectedValue(new TypeError("fetch failed", { cause: { code: "ENOTFOUND" } }));
  expect(await run()).toBe(1);
  expect(output).toContain("ENOTFOUND");
  expect(await saved()).toBeNull();
});

it("says that there was no answer when it is cut halfway", async () => {
  const cut = new ReadableStream({
    start: (controller) => controller.error(new DOMException("tardó", "TimeoutError")),
  });
  fetchFn.mockImplementation(async () => new Response(cut));
  expect(await run()).toBe(1);
  expect(output).toContain("no hubo respuesta del servicio de rutas (TimeoutError)");
  expect(await saved()).toBeNull();
});

it("says that there was no path when the answer is not JSON", async () => {
  fetchFn.mockImplementation(async () => new Response("<html>"));
  expect(await run()).toBe(1);
  expect(output).toContain("el servicio de rutas no dio un camino (200)");
});

it("does not call the service from CI", async () => {
  expect(await run(["ok"], { CI: "true" })).toBe(1);
  expect(fetchFn).not.toHaveBeenCalled();
});

it.each([[[]], [["otro"]], [["ok", "--algo"]]])("explains its use with %j", async (args) => {
  expect(await run(args)).toBe(1);
  expect(output).toContain("Uso: pnpm content:route <slug>");
  expect(fetchFn).not.toHaveBeenCalled();
});

it("needs valid content and at least two points", async () => {
  const tour = JSON.parse(await readFile(at("tour.json"), "utf8"));
  await writeFile(at("tour.json"), JSON.stringify({ ...tour, order: ["01-uno"] }));
  expect(await run()).toBe(1);
  expect(output).toContain('"02-dos" is not in the order');

  output = "";
  await rm(at("points/02-dos.md"));
  expect(await run()).toBe(1);
  expect(output).toContain("al menos dos puntos");
  expect(fetchFn).not.toHaveBeenCalled();
});
