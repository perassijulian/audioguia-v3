import type { GeoError } from "../browser/geolocation";
import { MAX_ACCURACY_M } from "../tour-engine";
import type { PositionFix } from "../tour-engine";

const BY_HAND = 
  "podés escuchar cada punto a mano: deslizá el panel hacia arriba para ver la lista.";
const UNUSABLE = `No pudimos usar tu ubicación. Igual ${BY_HAND}`;

const NOTICE_BY_ERROR: Readonly<Record<GeoError, string>> = {
  denied: `No tenemos permiso para usar tu ubicación. Igual ${BY_HAND}`,
  unavailable: UNUSABLE,
  unsupported: UNUSABLE,
  timeout: `Buscando señal de GPS. Mientras tanto, ${BY_HAND}`,
};

export function geoNotice(error: GeoError | null, lastFix: PositionFix | null): string | null {
  if (error !== null) return NOTICE_BY_ERROR[error];
  return lastFix === null ? `Buscando tu ubicación. Mientras tanto, ${BY_HAND}` : null;
}

export function accuracyNotice(lastFix: PositionFix | null): string | null {
  return lastFix !== null && lastFix.accuracyM > MAX_ACCURACY_M
    ? "GPS poco preciso: las historias pueden no arrancar solas. Podés escucharlas a mano."
    : null;
}
