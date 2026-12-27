import type { GeoError } from "../browser/geolocation";
import { NEARBY_KM } from "./tour-groups";

export type LocationStatus = "idle" | "locating" | "located" | GeoError;

const UNKNOWN =
  "No pudimos saber dónde estás. Los recorridos siguen por ciudad. Podés probar de nuevo.";

const NOTICE_BY_STATUS: Readonly<Record<Exclude<LocationStatus, "located">, string>> = {
  idle: "Con tu ubicación te mostramos primero los que tenés cerca. La usamos solo en este dispositivo: no se guarda ni se envía.",
  locating: "Buscando tu ubicación...",
  denied:
    "No tenemos permiso para usar tu ubicación. Los recorridos siguen por ciudad. Podés habilitarla en los ajustes del navegador.",
  unavailable: UNKNOWN,
  timeout: UNKNOWN,
  unsupported: UNKNOWN,
};

export function locationNotice(status: LocationStatus, nearbyCount: number): string {
  if (status !== "located") return NOTICE_BY_STATUS[status];
  if (nearbyCount === 0) {
    return `No hay recorridos a menos de ${NEARBY_KM} km. Podés explorar los de otros lugares.`;
  }
  const count = nearbyCount === 1 ? "1 recorrido" : `${nearbyCount} recorridos`;
  return `Hay ${count} a menos de ${NEARBY_KM} km.`;
}
