"use client";

import "leaflet/dist/leaflet.css";
import "./map.css";
import { divIcon } from "leaflet";
import Link from "next/link";
import { memo, useMemo } from "react";
import {
  AttributionControl,
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  ZoomControl,
} from "react-leaflet";

export interface MapMarker {
  id: string;
  number: number;
  title: string;
  lat: number;
  lng: number;
  href?: string;
}

export interface MapCanvasProps {
  markers: MapMarker[];
  showPath?: boolean;
}

const MAX_ZOOM = 19;
const MAX_INITIAL_ZOOM = 16;
const MARKER_PX = 48;

function createNumberIcon(number: number, title: string) {
  const badge = document.createElement("span");
  badge.className =
    "m-1.5 flex size-9 items-center justify-center rounded-full border-2 border-white bg-beacon text-lg font-bold text-white shadow-md";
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

// Sin memo, cada render pasa otra posición y Leaflet reubica el globo abierto: el mapa salta.
const NumberedMarker = memo(function NumberedMarker({ number, title, lat, lng, href }: MapMarker) {
  // Un ícono nuevo hace que Leaflet recree el marcador y pierda el foco.
  const icon = useMemo(() => createNumberIcon(number, title), [number, title]);

  return (
    <Marker position={[lat, lng]} icon={icon}>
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

export default function MapCanvas({ markers, showPath = false }: MapCanvasProps) {
  const positions = useMemo(
    () => markers.map(({ lat, lng }): [number, number] => [lat, lng]),
    [markers],
  );

  return (
    <MapContainer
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
      {markers.map((marker) => (
        <NumberedMarker key={marker.id} {...marker} />
      ))}
    </MapContainer>
  );
}
