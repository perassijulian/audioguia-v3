"use client";

import "leaflet/dist/leaflet.css";
import "./map.css";
import { divIcon } from "leaflet";
import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  PointTuple,
  Popup as LeafletPopup,
} from "leaflet";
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
  useMap,
  ZoomControl,
} from "react-leaflet";
import { NUMBER_BADGE } from "@/components/tour/NumberBadge";
import { Button } from "@/components/ui/Button";
import { addBackground } from "@/lib/map/add-background";
import { MAX_INITIAL_ZOOM } from "@/lib/map/zoom";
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

export type PathLines = [lat: number, lng: number][][];

export interface MapPosition {
  lat: number;
  lng: number;
  accuracyM: number;
}

/** Lo que tapan los bordes de la pantalla cuando el mapa la ocupa entera. */
export interface MapInsets {
  topPx: number;
  bottomPx: number;
  /** El zoom y "Centrar en mí" no entran en lo que queda libre: asomarían a medias. */
  areButtonsHidden?: boolean;
}

export interface MapCanvasProps {
  markers: MapMarker[];
  /** Las líneas que unen los puntos. Vacío, sin líneas. */
  path: PathLines;
  /** El que nombra el encabezado: suena ahora o es el próximo. */
  highlightedId?: string | null;
  /** El del audio activo. */
  currentId?: string | null;
  heardIds?: readonly string[];
  position?: MapPosition | null;
  insets?: MapInsets;
}

const link = (href: string, name: string) =>
  `<a href="${href}" target="_blank" rel="noopener">${name}</a>`;
const ATTRIBUTION = [
  link("https://openfreemap.org", "OpenFreeMap"),
  link("https://openmaptiles.org/", "© OpenMapTiles"),
  link("https://www.openstreetmap.org/copyright", "© OpenStreetMap"),
].join(" ");
const MAX_ZOOM = 19;
const EDGE_PX = 40;
const MIN_FREE_HEIGHT_PX = 120;
const NO_INSETS: MapInsets = { topPx: 0, bottomPx: 0 };
const MARKER_PX = 48;
const HIGHLIGHTED_Z_OFFSET = 1000;

// MapLibre is heavy: it loads apart, and the points do not wait for it.
function BaseMap() {
  const map = useMap();
  useEffect(
    () =>
      addBackground(map, async (onSettled) =>
        (await import("./base-layer")).createBaseLayer(onSettled),
      ),
    [map],
  );
  return null;
}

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

// En una pantalla baja el margen no puede comerse todo el alto: Leaflet se alejaría hasta ver el mundo.
function paddingFor(coveredPx: number, mapHeightPx: number): PointTuple {
  const maxPx = Math.max(0, (mapHeightPx - MIN_FREE_HEIGHT_PX) / 2);
  return [EDGE_PX, Math.min(coveredPx + EDGE_PX, maxPx)];
}

// Al cambiar el punto que suena o el alto del panel. Si después de mostrarlo el mapa se movió por otra
// razón, un cambio de alto no lo trae de vuelta.
function KeepCurrentInView({ current, coveredPx }: { current?: MapMarker; coveredPx: number }) {
  const map = useMap();
  const shownIdRef = useRef<string | undefined>(undefined);
  const wasMovedAwayRef = useRef(false);
  const isOwnMoveRef = useRef(false);
  const id = current?.id;
  const lat = current?.lat;
  const lng = current?.lng;

  useEffect(() => {
    const onMoveStart = () => {
      if (!isOwnMoveRef.current) wasMovedAwayRef.current = true;
    };
    map.on("movestart", onMoveStart);
    return () => {
      map.off("movestart", onMoveStart);
    };
  }, [map]);

  useEffect(() => {
    if (shownIdRef.current !== id) wasMovedAwayRef.current = false;
    shownIdRef.current = id;

    map.invalidateSize();
    if (lat === undefined || lng === undefined || wasMovedAwayRef.current) return;
    const padding = paddingFor(coveredPx, map.getSize().y);
    isOwnMoveRef.current = true;
    map.panInside([lat, lng], { paddingTopLeft: padding, paddingBottomRight: padding });
    isOwnMoveRef.current = false;
  }, [map, id, lat, lng, coveredPx]);

  return null;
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
  coveredPx,
}: MapMarker & { stage: PointStage; isHighlighted: boolean; coveredPx: number }) {
  const markerRef = useRef<LeafletMarker>(null);
  const popupRef = useRef<LeafletPopup>(null);
  const position = useMemo((): [number, number] => [lat, lng], [lat, lng]);
  // Un ícono nuevo hace que Leaflet recree el marcador y pierda el foco.
  const icon = useMemo(() => createNumberIcon(number, title), [number, title]);

  // Por la misma razón, el estado y el destaque van en atributos y no en el ícono.
  useEffect(() => {
    const badge = markerRef.current?.getElement()?.querySelector("[data-stage]");
    badge?.setAttribute("data-stage", stage);
    badge?.toggleAttribute("data-highlighted", isHighlighted);
  }, [stage, isHighlighted, icon]);

  // Las opciones del globo solo se leen al crearlo, y lo tapado cambia con el panel.
  useEffect(() => {
    const popup = popupRef.current;
    if (popup === null) return;
    const padding: PointTuple = [5, coveredPx + 5];
    popup.options.autoPanPaddingTopLeft = padding;
    popup.options.autoPanPaddingBottomRight = padding;
  }, [coveredPx]);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      zIndexOffset={isHighlighted ? HIGHLIGHTED_Z_OFFSET : 0}
    >
      <Popup ref={popupRef} closeButton={false}>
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
  path,
  highlightedId = null,
  currentId = null,
  heardIds = [],
  position = null,
  insets = NO_INSETS,
}: MapCanvasProps) {
  const mapRef = useRef<LeafletMap>(null);
  // Solo cuentan al crear el mapa. Con el camino, que puede dar una vuelta por afuera de los puntos.
  const bounds = [...markers.map(({ lat, lng }): [number, number] => [lat, lng]), ...path.flat()];
  // El mapa sigue por arriba de la pantalla lo que haga falta para que su centro sea el de la parte
  // libre. Así centrar, acercar y alejar no necesitan saber que hay un panel.
  const raisedPx = Math.max(0, insets.bottomPx - insets.topPx);
  const coveredPx = Math.max(insets.topPx, insets.bottomPx);
  const isFullScreen = insets !== NO_INSETS;

  return (
    <div className="relative h-full" data-buttons-hidden={insets.areButtonsHidden || undefined}>
      <div className="absolute inset-x-0 bottom-0" style={{ top: -raisedPx }}>
        <MapContainer
          ref={mapRef}
          bounds={bounds}
          boundsOptions={{
            // Todavía no hay mapa que medir. Los demás mapas no tienen nada tapado.
            padding: paddingFor(coveredPx, window.innerHeight + raisedPx),
            maxZoom: MAX_INITIAL_ZOOM,
          }}
          maxZoom={MAX_ZOOM}
          scrollWheelZoom={false}
          zoomControl={false}
          attributionControl={false}
        >
          <BaseMap />
          <AttributionControl prefix={ATTRIBUTION} />
          <ZoomControl
            position={isFullScreen ? "bottomleft" : "topleft"}
            zoomInTitle="Acercar"
            zoomOutTitle="Alejar"
          />
          {isFullScreen && (
            <KeepCurrentInView
              current={markers.find(({ id }) => id === currentId)}
              coveredPx={coveredPx}
            />
          )}
          {path.length > 0 && (
            <Polyline
              positions={path}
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
              coveredPx={coveredPx}
            />
          ))}
        </MapContainer>
      </div>
      {position && (
        <Button
          variant="secondary"
          // Arriba de la atribución.
          className="absolute right-[calc(env(safe-area-inset-right)+0.625rem)] bottom-[calc(var(--map-bottom)+2rem)] z-1000 shadow-float"
          onClick={() => mapRef.current?.panTo([position.lat, position.lng])}
        >
          Centrar en mí
        </Button>
      )}
    </div>
  );
}
