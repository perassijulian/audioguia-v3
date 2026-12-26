"use client";

import dynamic from "next/dynamic";
import { catchError } from "next/error";
import type { MapCanvasProps } from "./MapCanvas";

const MESSAGE = "flex h-full items-center justify-center p-4 text-center text-lg";

// Leaflet lee `window` al importarse.
const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => <p className={MESSAGE}>Cargando el mapa...</p>,
});

function MapFallback() {
  return <p className={MESSAGE}>No se pudo cargar el mapa. Podés seguir con la lista.</p>;
}

const MapErrorBoundary = catchError(MapFallback);

export function TourMap({ label, ...canvasProps }: MapCanvasProps & { label: string }) {
  if (canvasProps.markers.length === 0) return null;

  return (
    <section
      aria-label={label}
      className="tour-map h-[42svh] min-h-64 overflow-hidden rounded-xl border-2 border-channel"
    >
      <MapErrorBoundary>
        <MapCanvas {...canvasProps} />
      </MapErrorBoundary>
    </section>
  );
}
