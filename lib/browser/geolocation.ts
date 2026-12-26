import type { PositionFix } from "../tour-engine/types";

export type GeoError = "denied" | "unavailable" | "timeout" | "unsupported";

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 30000,
};

const ERROR_BY_CODE: Readonly<Record<number, GeoError>> = {
  1: "denied",
  2: "unavailable",
  3: "timeout",
};

export function watchPosition(
  onFix: (fix: PositionFix) => void,
  onError: (error: GeoError) => void,
  geo: Geolocation | undefined = navigator.geolocation,
): () => void {
  if (!geo) {
    onError("unsupported");
    return () => {};
  }

  const watchId = geo.watchPosition(
    ({ coords, timestamp }) =>
      onFix({
        lat: coords.latitude,
        lng: coords.longitude,
        accuracyM: coords.accuracy,
        timestampMs: timestamp,
      }),
    ({ code }) => onError(ERROR_BY_CODE[code] ?? "unavailable"),
    WATCH_OPTIONS,
  );

  return () => geo.clearWatch(watchId);
}
