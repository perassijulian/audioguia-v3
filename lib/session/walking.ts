import type { GeoError } from "../browser/geolocation";
import { distanceM } from "../geo/distance";
import type { LatLng } from "../geo/distance";
import { formatDistance } from "../geo/format-distance";
import { MAX_ACCURACY_M } from "../tour-engine";
import type { EngineState, PointId, PositionFix } from "../tour-engine";

const NEAREST_SHOWN_M = 10;

const isAccurate = ({ accuracyM }: PositionFix) => accuracyM <= MAX_ACCURACY_M;

// After an error the last reading is old: the person may be somewhere else.
export function usablePosition(
  error: GeoError | null,
  lastFix: PositionFix | null,
): PositionFix | null {
  if (error !== null || lastFix === null) return null;
  const { lat, lng, accuracyM } = lastFix;
  return [lat, lng, accuracyM].every(Number.isFinite) ? lastFix : null;
}

export function distanceText(position: PositionFix, point: LatLng): string {
  const meters = distanceM(position, point);
  const text = meters < NEAREST_SHOWN_M ? "Menos de 10 m" : formatDistance(meters);
  return isAccurate(position) ? text : `${text} aprox.`;
}

export function playsOnArrival(
  { userPaused, triggeredIds }: EngineState,
  pointId: PointId,
  position: PositionFix | null,
): boolean {
  return (
    position !== null && isAccurate(position) && !userPaused && !triggeredIds.includes(pointId)
  );
}

// Without a point to name, the tour is over.
export function stepText(pointIds: readonly PointId[], shownId: PointId | null): string {
  const step = shownId === null ? pointIds.length : pointIds.indexOf(shownId) + 1;
  return `${step} de ${pointIds.length}`;
}
