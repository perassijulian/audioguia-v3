import { z } from "zod";
import { distanceM, type LatLng } from "../geo/distance";
import { pastDate, text } from "./fields";

export const ROUTE_FILE = "route.json";
export const WALKWAYS_FILE = "walkways.json";

/** Más lejos que esto, el camino no lleva al punto. */
const MAX_GAP_M = 100;
const MAX_LEG_M = 10_000;
/** Lo que puede diferir la distancia de un tramo de la que mide su trazado. */
const LENGTH_TOLERANCE = { ratio: 0.05, meters: 20 };

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const vertexSchema = z.tuple([lat, lng]);
const pathSchema = z.array(vertexSchema).min(2);

/** `[lat, lng]`, como los espera Leaflet. */
export type Vertex = z.output<typeof vertexSchema>;

export const toLatLng = ([vertexLat, vertexLng]: Vertex): LatLng => ({ lat: vertexLat, lng: vertexLng });
const toVertex = (point: LatLng): Vertex => [point.lat, point.lng];

export const pathLengthM = (path: readonly Vertex[]) =>
  path
    .slice(1)
    .reduce((total, vertex, i) => total + distanceM(toLatLng(path[i]), toLatLng(vertex)), 0);

const legSchema = z
  .strictObject({
    distanceM: z.number().positive().max(MAX_LEG_M),
    path: pathSchema,
  })
  .refine(
    (leg) => {
      const lengthM = pathLengthM(leg.path);
      const { ratio, meters } = LENGTH_TOLERANCE;
      return Math.abs(leg.distanceM - lengthM) <= lengthM * ratio + meters;
    },
    { path: ["distanceM"], message: "is not the length of its path" },
  );

const usedWalkwaySchema = z.strictObject({ from: text, path: pathSchema });

/**
 * Pasos que el servicio de rutas esquiva y que una persona confirmó en el lugar. Cada uno va entre el
 * punto `from` y el siguiente, `to`, trazado en el sentido de la caminata.
 */
export const walkwaysFileSchema = z.strictObject({
  walkways: z.array(
    usedWalkwaySchema.extend({ to: text, reason: text, confirmedBy: text, confirmedOn: pastDate }),
  ),
});

export type Walkway = z.output<typeof walkwaysFileSchema>["walkways"][number];

/** El camino a pie, con los puntos y los pasos con los que se calculó: si ya no son esos, venció. */
export const walkingRouteSchema = z
  .strictObject({
    points: z.array(z.strictObject({ lat, lng })).min(2),
    walkways: z.array(usedWalkwaySchema),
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
  walkways: readonly Walkway[];
  route: WalkingRoute | null;
}

/** De un paso, lo que cambia el camino. */
export const toUsedWalkways = (walkways: readonly z.output<typeof usedWalkwaySchema>[]) =>
  walkways.map(({ from, path }) => ({ from, path }));

/** El camino guardado, o `null` si no hay o si cambiaron los puntos, su orden o los pasos. */
export function currentRoute({ points, walkways, route }: RoutedPoints): WalkingRoute | null {
  const isCurrent =
    route !== null &&
    route.points.length === points.length &&
    route.points.every((saved, i) => saved.lat === points[i].lat && saved.lng === points[i].lng) &&
    JSON.stringify(toUsedWalkways(walkways)) === JSON.stringify(toUsedWalkways(route.walkways));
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
export function pathLines({ points, walkways, route }: RoutedPoints): Vertex[][] {
  const legs = currentRoute({ points, walkways, route })?.legs ?? [];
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
