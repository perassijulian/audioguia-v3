"use client";

import "leaflet/dist/leaflet.css";
import "./map.css";
import { divIcon } from "leaflet";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import Link from "next/link";
import { memo, useEffect, useMemo, useRef } from "react";
import {
  AttributionControl,
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
} from "react-leaflet";
import { NUMBER_BADGE } from "@/components/tour/NumberBadge";
import { Button } from "@/components/ui/Button";
import { pointStage } from "@/lib/session/point-status";
import type { PointStage } from "@/lib/session/point-status";

export interface MapMarker {
  id: string;
  number: number;
  title: string;
  lat: number;
  lng: number;
  href?: string;
}

export interface MapPosition {
  lat: number;
  lng: number;
  accuracyM: number;
}

export interface MapCanvasProps {
  markers: MapMarker[];
  showPath?: boolean;
  /** El que nombra el encabezado: suena ahora o es el próximo. */
  highlightedId?: string | null;
  /** El del audio activo. */
  currentId?: string | null;
  heardIds?: readonly string[];
  position?: MapPosition | null;
}

const MAX_ZOOM = 19;
const MAX_INITIAL_ZOOM = 16;
const MARKER_PX = 48;
const HIGHLIGHTED_Z_OFFSET = 1000;

function createNumberIcon(number: number, title: string) {
  const badge = document.createElement("span");
  badge.className = `m-1.5 shadow-float data-highlighted:scale-125 data-highlighted:ring-4 data-highlighted:ring-foreground ${NUMBER_BADGE}`;
  badge.dataset.stage = "pending" satisfies PointStage;
  badge.textContent = String(number);

  const name = document.createElement("span");
  name.className = "sr-only";
  name.textContent = title;

  const content = document.createElement("div");
  content.append(badge, name);

  return divIcon({
    html: content,
    className: "",
    iconSize: [MARKER_PX, MARKER_PX],
    popupAnchor: [0, -MARKER_PX / 3],
  });
}

// Sin memo, acá y en la posición, cada render pasa otro array y Leaflet reubica el globo abierto:
// el mapa salta.
const NumberedMarker = memo(function NumberedMarker({
  number,
  title,
  lat,
  lng,
  href,
  stage,
  isHighlighted,
}: MapMarker & { stage: PointStage; isHighlighted: boolean }) {
  const markerRef = useRef<LeafletMarker>(null);
  const position = useMemo((): [number, number] => [lat, lng], [lat, lng]);
  // Un ícono nuevo hace que Leaflet recree el marcador y pierda el foco.
  const icon = useMemo(() => createNumberIcon(number, title), [number, title]);

  // Por la misma razón, el estado y el destaque van en atributos y no en el ícono.
  useEffect(() => {
    const badge = markerRef.current?.getElement()?.querySelector("[data-stage]");
    badge?.setAttribute("data-stage", stage);
    badge?.toggleAttribute("data-highlighted", isHighlighted);
  }, [stage, isHighlighted, icon]);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      zIndexOffset={isHighlighted ? HIGHLIGHTED_Z_OFFSET : 0}
    >
      <Popup closeButton={false}>
        {href === undefined ? (
          title
        ) : (
          <Link href={href} className="flex min-h-12 items-center">
            {title}
          </Link>
        )}
      </Popup>
    </Marker>
  );
});

const PositionLayer = memo(function PositionLayer({ lat, lng, accuracyM }: MapPosition) {
  return (
    <>
      <Circle
        center={[lat, lng]}
        radius={accuracyM}
        className="fill-position stroke-position"
        weight={2}
        fillOpacity={0.15}
        interactive={false}
      />
      <CircleMarker
        center={[lat, lng]}
        radius={10}
        className="fill-position stroke-surface"
        weight={4}
        fillOpacity={1}
        interactive={false}
      />
    </>
  );
});

export default function MapCanvas({
  markers,
  showPath = false,
  highlightedId = null,
  currentId = null,
  heardIds = [],
  position = null,
}: MapCanvasProps) {
  const mapRef = useRef<LeafletMap>(null);
  const positions = useMemo(
    () => markers.map(({ lat, lng }): [number, number] => [lat, lng]),
    [markers],
  );

  return (
    <div className="relative h-full">
      <MapContainer
        ref={mapRef}
        bounds={positions}
        boundsOptions={{ padding: [40, 40], maxZoom: MAX_INITIAL_ZOOM }}
        maxZoom={MAX_ZOOM}
        scrollWheelZoom={false}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={MAX_ZOOM}
          attribution='© colaboradores de <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
        />
        <AttributionControl prefix={false} />
        <ZoomControl zoomInTitle="Acercar" zoomOutTitle="Alejar" />
        {showPath && (
          <Polyline
            positions={positions}
            className="stroke-channel"
            weight={4}
            dashArray="1 9"
            interactive={false}
          />
        )}
        {position && (
          <PositionLayer lat={position.lat} lng={position.lng} accuracyM={position.accuracyM} />
        )}
        {markers.map((marker) => (
          <NumberedMarker
            key={marker.id}
            {...marker}
            stage={pointStage(marker.id, currentId, heardIds)}
            isHighlighted={marker.id === highlightedId}
          />
        ))}
      </MapContainer>
      {position && (
        <Button
          variant="secondary"
          className="absolute top-2.5 right-2.5 z-1000 shadow-float"
          onClick={() => mapRef.current?.panTo([position.lat, position.lng])}
        >
          Centrar en mí
        </Button>
      )}
    </div>
  );
}
