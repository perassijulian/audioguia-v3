import type { GeoError } from "../browser/geolocation";
import { NEARBY_KM } from "./tour-groups";

export type LocationStatus = "idle" | "locating" | "located" | GeoError;

const UNKNOWN =
  "No pudimos saber dónde estás. Los recorridos siguen por ciudad. Podés probar de nuevo.";

const NOTICE_BY_STATUS: Readonly<Record<Exclude<LocationStatus, "idle" | "located">, string>> = {
  locating: "Buscando tu ubicación... Se usa solo en este dispositivo: no se guarda ni se envía.",
  denied:
    "No tenemos permiso para usar tu ubicación. Los recorridos siguen por ciudad. Podés habilitarla en los ajustes del navegador.",
  unavailable: UNKNOWN,
  timeout: UNKNOWN,
  unsupported: UNKNOWN,
};

export function locationNotice(status: LocationStatus, nearbyCount: number): string | null {
  if (status === "idle") return null;
  if (status !== "located") return NOTICE_BY_STATUS[status];
  if (nearbyCount === 0) {
    return `No hay recorridos a menos de ${NEARBY_KM} km. Podés explorar los de otros lugares.`;
  }
  const count = nearbyCount === 1 ? "1 recorrido" : `${nearbyCount} recorridos`;
  return `Hay ${count} a menos de ${NEARBY_KM} km.`;
}
