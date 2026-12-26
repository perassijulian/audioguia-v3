import { distanceM, type LatLng } from "../geo/distance";
import type { Tour } from "./schema";

export const WALKING_SPEED_KMH = 4.5;

const WALKING_SPEED_M_PER_S = (WALKING_SPEED_KMH * 1000) / 3600;

export function routeDistanceM(points: readonly LatLng[]): number {
  return points.slice(1).reduce((total, point, i) => total + distanceM(points[i], point), 0);
}

export function tourDurationS({
  points,
  audio,
}: {
  points: readonly LatLng[];
  audio: Tour["audio"];
}): number {
  const audioS = Object.values(audio).reduce((total, { durationS }) => total + durationS, 0);
  return audioS + routeDistanceM(points) / WALKING_SPEED_M_PER_S;
}
