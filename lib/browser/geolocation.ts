import type { LatLng } from "../geo/distance";
import type { PositionFix } from "../tour-engine/types";

export type GeoError = "denied" | "unavailable" | "timeout" | "unsupported";

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: 30000,
};

// A few kilometers of error do not matter here, and a recent reading is good.
const SINGLE_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  maximumAge: 5 * 60_000,
  timeout: 15000,
};

const ERROR_BY_CODE: Readonly<Record<number, GeoError>> = {
  1: "denied",
  2: "unavailable",
  3: "timeout",
};

const toGeoError = ({ code }: GeolocationPositionError) => ERROR_BY_CODE[code] ?? "unavailable";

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
    (error) => onError(toGeoError(error)),
    WATCH_OPTIONS,
  );

  return () => geo.clearWatch(watchId);
}

/** A single reading, to know the area where the person is. */
export function readPosition(
  onPosition: (position: LatLng) => void,
  onError: (error: GeoError) => void,
  geo: Geolocation | undefined = navigator.geolocation,
): void {
  if (!geo) {
    onError("unsupported");
    return;
  }

  geo.getCurrentPosition(
    ({ coords }) => onPosition({ lat: coords.latitude, lng: coords.longitude }),
    (error) => onError(toGeoError(error)),
    SINGLE_OPTIONS,
  );
}
