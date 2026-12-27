import path from "node:path";
import { writeAtomically } from "../audio/json-file";
import { isCi } from "../ci";
import { listTourSlugs, loadTour } from "../content/load";
import type { Tour } from "../content/schema";
import { formatIssue } from "../content/validate";
import { visible } from "../content/visible";
import {
  currentRoute,
  ROUTE_FILE,
  routeGapsM,
  type WalkingRoute,
  walkingRouteSchema,
} from "../content/walking-route";
import { distanceM } from "../geo/distance";
import { fetchLegs } from "./osrm";

export interface RouteContext {
  root: string;
  env: Record<string, string | undefined>;
  print: (text: string) => void;
  printError: (text: string) => void;
  fetchFn: typeof fetch;
}

async function loadRoutableTour(slug: string, contentDir: string): Promise<Tour> {
  const { tour, issues } = await loadTour(slug, contentDir);
  // El camino guardado se puede reemplazar aunque esté roto.
  const problems = issues.filter((issue) => issue.path !== ROUTE_FILE);
  if (!tour || problems.length > 0) {
    throw new Error(["Primero corregí el contenido:", ...problems.map(formatIssue)].join("\n"));
  }
  if (tour.points.length < 2) throw new Error("El recorrido necesita al menos dos puntos.");
  return tour;
}

async function requestRoute({ points }: Tour, fetchFn: typeof fetch): Promise<WalkingRoute> {
  const result = walkingRouteSchema.safeParse({
    points: points.map(({ lat, lng }) => ({ lat, lng })),
    legs: await fetchLegs(points, fetchFn),
  });
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    ({ path: field, message }) => `- ${field.join(".")}: ${message}`,
  );
  throw new Error(["el servicio de rutas dio un camino que no sirve:", ...problems].join("\n"));
}

/** Un vértice por línea, para que se pueda leer un cambio. */
const toJson = (route: WalkingRoute) =>
  `${JSON.stringify(route, null, 2).replace(/\[\s+(-?[\d.]+),\s+(-?[\d.]+)\s+\]/g, "[$1, $2]")}\n`;

function describe({ slug, points }: Tour, route: WalkingRoute): string {
  const meters = (value: number) => `${Math.round(value)} m`;
  const straight = points.slice(1).map((point, i) => distanceM(points[i], point));
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const compare = (walkM: number, straightM: number) =>
    `${meters(walkM)} a pie, ${meters(straightM)} en recta`;
  return [
    `${slug}: camino a pie`,
    ...route.legs.map(
      (leg, i) =>
        `- ${points[i].id} a ${points[i + 1].id}: ${compare(leg.distanceM, straight[i])}`,
    ),
    `Total: ${compare(sum(route.legs.map((leg) => leg.distanceM)), sum(straight))}`,
    "Distancia de cada punto al camino:",
    ...routeGapsM(route).map((gapM, i) => `- ${points[i].id}: el camino queda a ${meters(gapM)}`),
  ].join("\n");
}

/** Devuelve el código de salida. */
export async function runGenerateRoute(
  args: string[],
  { root, env, print, printError, fetchFn }: RouteContext,
): Promise<number> {
  const contentDir = path.join(root, "content/tours");
  try {
    const slugs = await listTourSlugs(contentDir);
    const [slug] = args;
    if (args.length !== 1 || !slugs.includes(slug)) {
      throw new Error(
        `Uso: pnpm content:route <slug>\nRecorridos: ${slugs.map(visible).join(", ")}`,
      );
    }
    const tour = await loadRoutableTour(slug, contentDir);
    const file = `content/tours/${slug}/${ROUTE_FILE}`;

    const saved = currentRoute(tour);
    if (saved) {
      print(describe(tour, saved));
      print(`Los puntos no cambiaron: no se pidió de nuevo. Para rehacerlo, borrá ${file}.`);
      return 0;
    }

    if (isCi(env)) throw new Error("En CI no se llama al servicio de rutas.");
    let route: WalkingRoute;
    try {
      route = await requestRoute(tour, fetchFn);
      await writeAtomically(path.join(root, file), toJson(route));
    } catch (error) {
      const { code, message } = error as NodeJS.ErrnoException;
      const reason = code === undefined ? message : `no se pudo escribir ${file} (${code})`;
      throw new Error(`No se guardó nada: ${reason}`);
    }
    print(describe(tour, route));
    print(`Guardado en ${file}. Mirá el trazado en el mapa antes de commitearlo.`);
    return 0;
  } catch (error) {
    printError(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
