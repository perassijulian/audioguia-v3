import { distanceM } from "../geo/distance";
import type { Tour } from "./schema";
import { currentRoute, type RoutedPoints } from "./walking-route";

export const WALKING_SPEED_KMH = 4.5;

const WALKING_SPEED_M_PER_S = (WALKING_SPEED_KMH * 1000) / 3600;

/** Por el camino a pie o, si no hay uno vigente, en línea recta entre los puntos. */
export function walkDistanceM({ points, walkways, route }: RoutedPoints): number {
  const legs =
    currentRoute({ points, walkways, route })?.legs.map((leg) => leg.distanceM) ??
    points.slice(1).map((point, i) => distanceM(points[i], point));
  return legs.reduce((total, legM) => total + legM, 0);
}

export function tourDurationS({ audio, ...walk }: RoutedPoints & Pick<Tour, "audio">): number {
  const audioS = Object.values(audio).reduce((total, { durationS }) => total + durationS, 0);
  return audioS + walkDistanceM(walk) / WALKING_SPEED_M_PER_S;
}
