import { z } from "zod";
import { distanceM, type LatLng } from "../geo/distance";

export const ROUTE_FILE = "route.json";

/** Más lejos que esto, el camino no lleva al punto. */
const MAX_GAP_M = 100;
const MAX_LEG_M = 10_000;
/** Lo que puede diferir la distancia de un tramo de la que mide su trazado. */
const LENGTH_TOLERANCE = { ratio: 0.05, meters: 20 };

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const vertexSchema = z.tuple([lat, lng]);

/** `[lat, lng]`, como los espera Leaflet. */
export type Vertex = z.output<typeof vertexSchema>;

const toLatLng = ([vertexLat, vertexLng]: Vertex): LatLng => ({ lat: vertexLat, lng: vertexLng });
const toVertex = (point: LatLng): Vertex => [point.lat, point.lng];

const pathLengthM = (path: readonly Vertex[]) =>
  path
    .slice(1)
    .reduce((total, vertex, i) => total + distanceM(toLatLng(path[i]), toLatLng(vertex)), 0);

const legSchema = z
  .strictObject({
    distanceM: z.number().positive().max(MAX_LEG_M),
    path: z.array(vertexSchema).min(2),
  })
  .refine(
    (leg) => {
      const lengthM = pathLengthM(leg.path);
      const { ratio, meters } = LENGTH_TOLERANCE;
      return Math.abs(leg.distanceM - lengthM) <= lengthM * ratio + meters;
    },
    { path: ["distanceM"], message: "is not the length of its path" },
  );

/** El camino a pie, con los puntos con los que se calculó: si ya no son esos, venció. */
export const walkingRouteSchema = z
  .strictObject({
    points: z.array(z.strictObject({ lat, lng })).min(2),
    legs: z.array(legSchema),
  })
  .superRefine(({ points, legs }, context) => {
    if (legs.length !== points.length - 1) {
      context.addIssue({
        code: "custom",
        path: ["legs"],
        message: "must be one less than the points",
      });
      return;
    }
    legs.forEach(({ path }, i) => {
      // Un camino vacío ya es un problema, y esto corre igual.
      if (path.length === 0) return;
      const gapM = Math.max(
        distanceM(points[i], toLatLng(path[0])),
        distanceM(points[i + 1], toLatLng(path[path.length - 1])),
      );
      if (gapM <= MAX_GAP_M) return;
      context.addIssue({
        code: "custom",
        path: ["legs", i, "path"],
        message: `ends ${Math.round(gapM)} m away from its point`,
      });
    });
  });

export type WalkingRoute = z.output<typeof walkingRouteSchema>;

export interface RoutedPoints {
  points: readonly LatLng[];
  route: WalkingRoute | null;
}

/** El camino guardado, o `null` si no hay o si los puntos cambiaron de lugar o de orden. */
export function currentRoute({ points, route }: RoutedPoints): WalkingRoute | null {
  const isCurrent =
    route !== null &&
    route.points.length === points.length &&
    route.points.every((saved, i) => saved.lat === points[i].lat && saved.lng === points[i].lng);
  return isCurrent ? route : null;
}

/** Cuánto se aparta el camino de cada punto. */
export function routeGapsM({ points, legs }: WalkingRoute): number[] {
  return points.map((point, i) => {
    const vertex = i < legs.length ? legs[i].path[0] : legs[i - 1].path[legs[i - 1].path.length - 1];
    return distanceM(point, toLatLng(vertex));
  });
}

const isSameVertex = (a: Vertex, b: Vertex) => a[0] === b[0] && a[1] === b[1];

/**
 * Lo que se dibuja: el camino vigente, que llega hasta cada punto, o la recta entre ellos. Un tramo
 * entre los mismos dos vértices va una sola vez, en cualquier sentido: dos líneas de puntos encimadas
 * se ven como una mancha. Los que se enciman con otros vértices quedan repetidos.
 */
export function pathLines({ points, route }: RoutedPoints): Vertex[][] {
  const legs = currentRoute({ points, route })?.legs ?? [];
  const walked = points.flatMap((point, i) => [toVertex(point), ...(legs[i]?.path ?? [])]);

  const drawn = new Set<string>();
  const lines: Vertex[][] = [];
  walked.slice(1).forEach((to, i) => {
    const from = walked[i];
    if (isSameVertex(from, to)) return;
    const stretch = [from, to].map(String).sort().join(" ");
    if (drawn.has(stretch)) return;
    drawn.add(stretch);
    const line = lines.at(-1);
    if (line && isSameVertex(line[line.length - 1], from)) line.push(to);
    else lines.push([from, to]);
  });
  return lines;
}
