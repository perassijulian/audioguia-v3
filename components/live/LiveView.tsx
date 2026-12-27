import { useEffect, useMemo, useRef, useState } from "react";
import type { LiveTourData } from "@/lib/content/live-tour";
import { TourMap } from "@/components/map/TourMap";
import { ButtonLink } from "@/components/ui/Button";
import type { AudioTimeline } from "@/lib/browser/audio-player";
import type { GeoError } from "@/lib/browser/geolocation";
import { accuracyNotice, geoNotice } from "@/lib/session/geo-notice";
import { announcement, headline, panelText } from "@/lib/session/headline";
import { pauseNotice } from "@/lib/session/pause-notice";
import { heardIdsIn } from "@/lib/session/progress";
import type { PointOutcomes } from "@/lib/session/session";
import { distanceText, playsOnArrival, stepText, usablePosition } from "@/lib/session/walking";
import { currentPointId } from "@/lib/tour-engine";
import type { EngineEvent, EngineState, PointId, PositionFix } from "@/lib/tour-engine";
import { DebugPanel } from "./DebugPanel";
import { LivePanel } from "./LivePanel";
import { PlayerControls } from "./PlayerControls";
import { PointList } from "./PointList";
import { SeekBar } from "./SeekBar";
import { useLiveLayout } from "./useLiveLayout";

const NOTICE =
  "pointer-events-auto mb-2 rounded-base border border-line bg-surface p-3 leading-snug shadow-float";

const PANEL_TITLE = "text-[1.1875rem] leading-6 font-bold";

interface LiveViewProps {
  slug: string;
  title: string;
  points: LiveTourData["points"];
  path: LiveTourData["path"];
  debug: boolean;
  state: EngineState;
  outcomes: PointOutcomes;
  timeline: AudioTimeline;
  geoError: GeoError | null;
  lastFix: PositionFix | null;
  canScreenTurnOff: boolean;
  downloadNotice: string | null;
  onDismissDownloadNotice: () => void;
  onEvent: (event: EngineEvent) => void;
  onSimulateFix: (fix: PositionFix) => void;
}

export function LiveView({
  slug,
  title,
  points,
  path,
  debug,
  state,
  outcomes,
  timeline,
  geoError,
  lastFix,
  canScreenTurnOff,
  downloadNotice,
  onDismissDownloadNotice,
  onEvent,
  onSimulateFix,
}: LiveViewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Only the person changes it: arriving at a point or the end of an audio do not.
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const { screenRef, headerRef, panelRef, closedPartRef, layout } = useLiveLayout(isPanelOpen);
  const markers = useMemo(
    () => points.map(({ id, title, lat, lng }, i) => ({ id, number: i + 1, title, lat, lng })),
    [points],
  );

  // The tapped button is gone, and with it the focus.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const titleOf = (id: PointId) => points.find((point) => point.id === id)?.title ?? "";
  const current = headline(state, outcomes);
  const shownId = current?.pointId ?? null;
  const isWalking = state.audio.status === "idle" && state.pendingId === null;
  const nextPoint = isWalking ? points.find(({ id }) => id === shownId) : undefined;
  const position = usablePosition(geoError, lastFix);
  const pausedText = pauseNotice(state);
  const geoText = geoNotice(geoError, lastFix);
  const accuracyText = geoText === null ? accuracyNotice(lastFix) : null;
  const heardIds = heardIdsIn(outcomes);
  const areNoticesInPanel = layout?.noticesRoomPx === null;
  const distance = nextPoint && position ? distanceText(position, nextPoint) : null;
  const arrival =
    nextPoint && playsOnArrival(state, nextPoint.id, position) ? "Suena al llegar" : null;
  const text = current && panelText(state, current.label, [distance, arrival]);
  const { audio } = state;
  const movablePointId =
    audio.status === "requested" || audio.status === "playing" || audio.status === "paused"
      ? audio.pointId
      : null;
  // Over what the open panel leaves of the map, they would cover the point. They are still announced.
  const areNoticesHidden = isPanelOpen && !areNoticesInPanel;

  return (
    <div ref={screenRef} data-live-screen className="fixed inset-0 overflow-hidden">
      <header
        ref={headerRef}
        className="absolute top-[calc(env(safe-area-inset-top)+0.625rem)] right-[calc(env(safe-area-inset-right)+0.625rem)] left-[calc(env(safe-area-inset-left)+0.625rem)] z-10 mx-auto flex h-11 max-w-xl items-center rounded-full bg-surface shadow-float"
      >
        <ButtonLink variant="round" href={`/recorridos/${slug}`} aria-label="Volver al recorrido">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-5.5 fill-none stroke-current"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </ButtonLink>
        {/* Cut only for the eyes: a screen reader reads the whole title. */}
        <h1 ref={headingRef} tabIndex={-1} className="min-w-0 grow truncate font-semibold">
          {title}
        </h1>
        {current && (
          <p className="shrink-0 pr-4 pl-2.5 text-[0.9375rem] font-semibold text-muted">
            <span className="sr-only">Punto </span>
            {stepText(
              points.map(({ id }) => id),
              shownId,
            )}
          </p>
        )}
      </header>

      <main className="flex h-full flex-col justify-end">
        <p role="status" className="sr-only">
          {announcement(state, outcomes, titleOf)}
        </p>

        {/* It waits for the measures, because the map takes its first view only once. */}
        {layout && (
          <TourMap
            label="Mapa con los puntos y tu posición"
            markers={markers}
            path={path}
            highlightedId={shownId}
            currentId={currentPointId(state)}
            heardIds={heardIds}
            position={position}
            insets={layout}
          />
        )}

        <LivePanel
          panelRef={panelRef}
          closedPartRef={closedPartRef}
          isOpen={isPanelOpen}
          onOpenChange={setIsPanelOpen}
          summary={
            text &&
            (shownId === null ? (
              <p className={PANEL_TITLE}>{text.detail}</p>
            ) : (
              <>
                <h2 className={`line-clamp-2 ${PANEL_TITLE}`}>
                  {text.spokenLabel && <span className="sr-only">{text.spokenLabel}: </span>}
                  {titleOf(shownId)}
                </h2>
                <p className="truncate leading-snug text-muted">{text.detail}</p>
              </>
            ))
          }
          controls={
            <PlayerControls
              state={state}
              shownId={shownId}
              timeline={movablePointId === null ? null : timeline}
              onEvent={onEvent}
            />
          }
          openControls={
            movablePointId !== null && <SeekBar key={movablePointId} timeline={timeline} />
          }
          isFullHeight={areNoticesInPanel}
          maxHeightPx={layout?.maxPanelPx ?? null}
          notices={
            // Over the map, so they do not move the buttons when they come and go. Without room there,
            // after the buttons, inside what scrolls. Only the place changes: a live region that is
            // mounted again may not be read.
            <div
              className={
                areNoticesInPanel
                  ? "shrink-0 px-4 pt-2"
                  : areNoticesHidden
                    ? "sr-only"
                    : "pointer-events-none absolute inset-x-0 mx-auto max-w-xl overflow-y-auto px-3 pt-2"
              }
              style={
                areNoticesInPanel || areNoticesHidden
                  ? undefined
                  : { top: layout?.topPx ?? 0, maxHeight: layout?.noticesRoomPx ?? undefined }
              }
            >
              <div role="status">
                {downloadNotice && (
                  <div className="pointer-events-auto mb-2 flex items-start gap-2 rounded-base border border-line bg-surface pl-3 leading-snug shadow-float">
                    <p className="grow py-3">{downloadNotice}</p>
                    <button
                      type="button"
                      // Nor can it take the focus out of sight.
                      className={`min-h-12 shrink-0 px-3 font-semibold underline ${areNoticesHidden ? "invisible" : ""}`}
                      aria-label="Cerrar el aviso de la descarga"
                      onClick={() => {
                        // This button goes away with the tap, and the focus would go with it.
                        headingRef.current?.focus();
                        onDismissDownloadNotice();
                      }}
                    >
                      Cerrar
                    </button>
                  </div>
                )}
              </div>
              {/* Not atomic: a new notice must not read the others again. */}
              <div role="status" aria-atomic="false">
                {pausedText && <p className={NOTICE}>{pausedText}</p>}
                {geoText && <p className={NOTICE}>{geoText}</p>}
                {canScreenTurnOff && (
                  <p className={NOTICE}>
                    Tu navegador no puede mantener la pantalla prendida. Tocala cada tanto para que no
                    se bloquee.
                  </p>
                )}
              </div>
              {/* Not announced: accuracy comes and goes, and it would repeat all along the walk. */}
              {accuracyText && <p className={NOTICE}>{accuracyText}</p>}
            </div>
          }
        >
          <PointList
            points={points}
            state={state}
            outcomes={outcomes}
            heardIds={heardIds}
            shownId={shownId}
            onEvent={onEvent}
          />
          {debug && (
            <div className="p-4">
              <DebugPanel
                points={points}
                state={state}
                lastFix={lastFix}
                onSimulateFix={onSimulateFix}
              />
            </div>
          )}
        </LivePanel>
      </main>
    </div>
  );
}
