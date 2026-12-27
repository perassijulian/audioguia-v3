"use client";

import dynamic from "next/dynamic";
import { catchError } from "next/error";
import type { CSSProperties } from "react";
import type { MapCanvasProps } from "./MapCanvas";

const MESSAGE =
  "flex h-full items-center justify-center px-4 pt-[calc(var(--map-top)+1rem)] pb-[calc(var(--map-bottom)+1rem)] text-center text-lg";

// Leaflet lee `window` al importarse.
const MapCanvas = dynamic(() => import("./MapCanvas"), {
  ssr: false,
  loading: () => <p className={MESSAGE}>Cargando el mapa...</p>,
});

function MapFallback() {
  return <p className={MESSAGE}>No se pudo cargar el mapa. Podés seguir con la lista.</p>;
}

const MapErrorBoundary = catchError(MapFallback);

// With `insets` it fills its container, and they say how much of it is covered.
export function TourMap({ label, ...canvasProps }: MapCanvasProps & { label: string }) {
  const { markers, insets } = canvasProps;
  if (markers.length === 0) return null;

  const covered = {
    "--map-top": `${insets?.topPx ?? 0}px`,
    "--map-bottom": `${insets?.bottomPx ?? 0}px`,
  } as CSSProperties;

  return (
    <section
      aria-label={label}
      style={covered}
      className={`tour-map overflow-hidden ${insets ? "absolute inset-0" : "h-[42svh] min-h-64 rounded-base border border-line"}`}
    >
      <MapErrorBoundary>
        <MapCanvas {...canvasProps} />
      </MapErrorBoundary>
    </section>
  );
}
