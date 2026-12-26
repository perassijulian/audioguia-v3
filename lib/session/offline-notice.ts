import type { OfflineStatus } from "../browser/tour-download";

export interface OfflineNotice {
  text: string | null;
  action: { type: "download" | "reload"; label: string } | null;
}

const WITH_CONNECTION = "los audios que falten se escuchan con conexión.";
const RETRY = { type: "download", label: "Reintentar" } as const;

const NOTICE_BY_STATUS: Readonly<Record<OfflineStatus["type"], OfflineNotice>> = {
  checking: { text: null, action: null },
  unsupported: {
    text: "Este navegador no permite guardar el recorrido. Podés empezar igual: los audios se escuchan con conexión.",
    action: null,
  },
  missing: { text: null, action: { type: "download", label: "Descargar" } },
  stale: {
    text: "El recorrido cambió desde que lo descargaste. Descargalo de nuevo para tenerlo completo sin conexión.",
    action: { type: "download", label: "Descargar de nuevo" },
  },
  downloading: { text: "Descargando el recorrido. Podés empezar igual.", action: null },
  ready: { text: "Recorrido descargado. Ya funciona sin conexión.", action: null },
  updated: {
    text: "Se descargó una versión más nueva del recorrido. Recargá la página para usarla.",
    action: { type: "reload", label: "Recargar" },
  },
  failed: {
    text: `La descarga quedó incompleta. Podés reintentar o empezar igual: ${WITH_CONNECTION}`,
    action: RETRY,
  },
  "no-space": {
    text: `No hay lugar suficiente en este dispositivo. Liberá espacio y reintentá, o empezá igual: ${WITH_CONNECTION}`,
    action: RETRY,
  },
};

export const offlineNotice = (type: OfflineStatus["type"]): OfflineNotice => NOTICE_BY_STATUS[type];

const megabytes = (bytes: number) =>
  (bytes / 1_000_000).toLocaleString("es-AR", { maximumFractionDigits: 1 });

export function progressText({ savedBytes, totalBytes }: { savedBytes: number; totalBytes: number }) {
  if (totalBytes === 0) return "Preparando la descarga...";
  return `${megabytes(savedBytes)} de ${megabytes(totalBytes)} MB`;
}
