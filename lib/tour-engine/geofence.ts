import { distanceM } from "../geo/distance";
import type { EnginePoint, PointId, PositionFix } from "./types";

export const MAX_ACCURACY_M = 50;
export const REQUIRED_CONSECUTIVE_FIXES = 2;

export interface GeofenceState {
  counts: Readonly<Record<PointId, number>>;
  lastFix: PositionFix | null;
}

export function createGeofence(): GeofenceState {
  return { counts: {}, lastFix: null };
}

function isUsable(fix: PositionFix): boolean {
  return (
    Number.isFinite(fix.lat) &&
    Number.isFinite(fix.lng) &&
    Number.isFinite(fix.accuracyM) &&
    fix.accuracyM <= MAX_ACCURACY_M
  );
}

export function updateGeofence(
  state: GeofenceState,
  points: readonly EnginePoint[],
  fix: PositionFix,
): GeofenceState {
  if (!isUsable(fix)) return state;

  const counts: Record<PointId, number> = {};
  for (const point of points) {
    const isInside = distanceM(point, fix) <= point.radiusM;
    counts[point.id] = isInside ? (state.counts[point.id] ?? 0) + 1 : 0;
  }

  return { counts, lastFix: fix };
}

export function confirmedInside(state: GeofenceState): PointId[] {
  return Object.keys(state.counts).filter(
    (id) => state.counts[id] >= REQUIRED_CONSECUTIVE_FIXES,
  );
}
