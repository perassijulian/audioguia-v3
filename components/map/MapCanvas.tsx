"use client";

import "leaflet/dist/leaflet.css";
import "./map.css";
import { divIcon } from "leaflet";
import type {
  LeafletEvent,
  LeafletKeyboardEvent,
  Marker as LeafletMarker,
  Popup as LeafletPopup,
} from "leaflet";
import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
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
import { fitPadding, holdAfterMove, pointPadding } from "@/lib/map/map-view";
import type { MapHold } from "@/lib/map/map-view";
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
  /** De cada costado, lo que ocupan los botones del mapa cuando queda poco alto. */
  sidePx?: number;
  /** El zoom y "Centrar en mí" no entran en lo que queda libre: asomarían a medias. */
  areButtonsHidden?: boolean;
}

export interface MapCanvasProps {
  markers: MapMarker[];
  /** Las líneas que unen los puntos. Vacío, sin líneas. */
  path: PathLines;
  /** El que nombra el panel: suena ahora o es el próximo. */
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
    // Ya se dibuja centrado, pero sin esto el foco del teclado lo trae a la vista solo por la mitad.
    iconAnchor: [MARKER_PX / 2, MARKER_PX / 2],
    popupAnchor: [0, -MARKER_PX / 3],
  });
}

interface MapViewProps {
  hold: MapHold;
  onHoldChange: Dispatch<SetStateAction<MapHold>>;
  /** El punto que nombra el panel. */
  named?: MapMarker;
  position: MapPosition | null;
  coveredPx: number;
  sidePx: number;
}

// Mueve el mapa solo mientras la persona no lo haya movido: a mano queda donde lo dejó, y con "Centrar en
// mí" la sigue a ella. Nunca durante un zoom: Leaflet lo termina con el centro que tenía al empezar, y un
// pellizco perdería el suyo.
function MapView({ hold, onHoldChange, named, position, coveredPx, sidePx }: MapViewProps) {
  const map = useMap();
  const isOwnMoveRef = useRef(false);
  const isOwnPanRef = useRef(false);
  const zoomRef = useRef<{ isPinch: boolean; isOver: boolean } | null>(null);
  const [isZooming, setIsZooming] = useState(false);
  const shownRef = useRef("");
  const personLat = position?.lat;
  const personLng = position?.lng;
  const lat = named?.lat;
  const lng = named?.lng;

  useEffect(() => {
    const takeByHand = () => onHoldChange("hand");
    const onKeyDown = ({ originalEvent }: LeafletKeyboardEvent) => {
      const { key, target, altKey, ctrlKey, metaKey } = originalEvent;
      // Con el foco en un marcador, las flechas no mueven el mapa.
      if (target !== map.getContainer() || altKey || ctrlKey || metaKey) return;
      if (key.startsWith("Arrow")) takeByHand();
    };
    const onZoomStart = () => {
      zoomRef.current = { isPinch: false, isOver: false };
      setIsZooming(true);
    };
    const onZoom = (event: LeafletEvent) => {
      // Leaflet lo agrega al aviso, y sus tipos no lo dicen.
      const isPinch = "pinch" in event && event.pinch === true;
      if (isPinch && zoomRef.current !== null) zoomRef.current.isPinch = true;
    };
    const onZoomEnd = () => {
      if (zoomRef.current !== null) zoomRef.current.isOver = true;
    };
    const onMoveStart = () => {
      if (isOwnMoveRef.current) isOwnPanRef.current = true;
    };
    const onMoveEnd = () => {
      const zoom = zoomRef.current;
      const hasZoomEnded = zoom !== null && zoom.isOver;
      if (isOwnMoveRef.current || (isOwnPanRef.current && !hasZoomEnded)) {
        // También si un toque en el zoom lo cortó a mitad de camino: ese lugar no lo eligió nadie.
        isOwnPanRef.current = false;
        return;
      }
      if (zoom !== null && !hasZoomEnded) return;
      zoomRef.current = null;
      setIsZooming(false);
      const cause = zoom === null ? "other" : zoom.isPinch ? "pinch" : "zoom";
      const fromPersonPx =
        personLat === undefined || personLng === undefined
          ? null
          : map
              .latLngToContainerPoint([personLat, personLng])
              .distanceTo(map.getSize().divideBy(2));
      onHoldChange((hold) => holdAfterMove(hold, cause, fromPersonPx));
    };
    map.on("dragstart", takeByHand);
    map.on("keydown", onKeyDown);
    map.on("zoomstart", onZoomStart);
    map.on("zoom", onZoom);
    map.on("zoomend", onZoomEnd);
    map.on("movestart", onMoveStart);
    map.on("moveend", onMoveEnd);
    return () => {
      map.off("dragstart", takeByHand);
      map.off("keydown", onKeyDown);
      map.off("zoomstart", onZoomStart);
      map.off("zoom", onZoom);
      map.off("zoomend", onZoomEnd);
      map.off("movestart", onMoveStart);
      map.off("moveend", onMoveEnd);
    };
  }, [map, onHoldChange, personLat, personLng]);

  // Marca como propio lo que Leaflet avisa en el momento. El final de una animación llega después.
  const moveOnItsOwn = useCallback((move: () => void) => {
    isOwnMoveRef.current = true;
    move();
    isOwnMoveRef.current = false;
  }, []);

  // El `ref` ya sabe de un zoom que empezó después del último render, y el estado vuelve a correr esto
  // cuando termina.
  useEffect(() => {
    if (isZooming || zoomRef.current !== null) return;
    moveOnItsOwn(() => {
      // Una animación a medias seguiría hasta un lugar calculado con el alto de antes.
      map.stop();
      map.invalidateSize();
    });
  }, [map, moveOnItsOwn, isZooming, coveredPx]);

  useEffect(() => {
    if (isZooming || zoomRef.current !== null) return;
    const wanted = [lat, lng, coveredPx, sidePx].join();
    // Ni después de un zoom con los botones ni al dejar de seguir a la persona: la vista es la que eligió.
    const isShown = shownRef.current === wanted;
    shownRef.current = hold === "hand" ? "" : wanted;
    if (hold !== "tour" || isShown || lat === undefined || lng === undefined) return;
    const padding = pointPadding({ coveredPx, sidePx, mapHeightPx: map.getSize().y });
    moveOnItsOwn(() =>
      map.panInside([lat, lng], { paddingTopLeft: padding, paddingBottomRight: padding }),
    );
  }, [map, moveOnItsOwn, isZooming, hold, lat, lng, coveredPx, sidePx]);

  useEffect(() => {
    if (isZooming || zoomRef.current !== null) return;
    if (hold !== "person" || personLat === undefined || personLng === undefined) return;
    moveOnItsOwn(() => map.panTo([personLat, personLng]));
  }, [map, moveOnItsOwn, isZooming, hold, personLat, personLng, coveredPx]);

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
    const padding: [number, number] = [5, coveredPx + 5];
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
  const [hold, setHold] = useState<MapHold>("tour");
  const [lastSoundingId, setLastSoundingId] = useState(currentId);
  // Un punto que empieza a sonar se muestra aunque la persona haya movido el mapa, salvo que la siga a ella.
  if (currentId !== lastSoundingId) {
    setLastSoundingId(currentId);
    if (currentId !== null && hold === "hand") setHold("tour");
  }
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
          bounds={bounds}
          boundsOptions={{
            // Todavía no hay mapa que medir. Los demás mapas no tienen nada tapado.
            padding: fitPadding(coveredPx, window.innerHeight + raisedPx),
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
            <MapView
              hold={hold}
              onHoldChange={setHold}
              named={markers.find(({ id }) => id === highlightedId)}
              position={position}
              coveredPx={coveredPx}
              sidePx={insets.sidePx ?? 0}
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
          variant="roundFloating"
          aria-label="Centrar en mí"
          aria-pressed={hold === "person"}
          // Arriba de la atribución.
          className="absolute right-[calc(env(safe-area-inset-right)+0.625rem)] bottom-[calc(var(--map-bottom)+1.875rem)] z-1000"
          onClick={() => setHold("person")}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-6 fill-none stroke-current"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="6.5" />
            <circle cx="12" cy="12" r="2.6" className="fill-current stroke-none" />
            <path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4" />
          </svg>
        </Button>
      )}
    </div>
  );
}
