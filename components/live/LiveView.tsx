import { useEffect, useMemo, useRef } from "react";
import type { LiveTourData } from "@/lib/content/live-tour";
import { TourMap } from "@/components/map/TourMap";
import { MountainHeader } from "@/components/tour/MountainHeader";
import type { GeoError } from "@/lib/browser/geolocation";
import { accuracyNotice, geoNotice } from "@/lib/session/geo-notice";
import { announcement, headline } from "@/lib/session/headline";
import { pauseNotice } from "@/lib/session/pause-notice";
import { heardIdsIn } from "@/lib/session/progress";
import type { PointOutcomes } from "@/lib/session/session";
import { currentPointId } from "@/lib/tour-engine";
import type { EngineEvent, EngineState, PointId, PositionFix } from "@/lib/tour-engine";
import { DebugPanel } from "./DebugPanel";
import { LiveControls } from "./LiveControls";
import { PointList } from "./PointList";

const NOTICE = "mb-3 rounded-base border border-line bg-surface p-3 text-lg";

interface LiveViewProps {
  title: string;
  points: LiveTourData["points"];
  debug: boolean;
  state: EngineState;
  outcomes: PointOutcomes;
  geoError: GeoError | null;
  lastFix: PositionFix | null;
  canScreenTurnOff: boolean;
  downloadNotice: string | null;
  onDismissDownloadNotice: () => void;
  onEvent: (event: EngineEvent) => void;
  onSimulateFix: (fix: PositionFix) => void;
}

export function LiveView({
  title,
  points,
  debug,
  state,
  outcomes,
  geoError,
  lastFix,
  canScreenTurnOff,
  downloadNotice,
  onDismissDownloadNotice,
  onEvent,
  onSimulateFix,
}: LiveViewProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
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
  const pausedText = pauseNotice(state);
  const geoText = geoNotice(geoError, lastFix);
  const accuracyText = geoText === null ? accuracyNotice(lastFix) : null;
  const heardIds = heardIdsIn(outcomes);

  return (
    <>
      <MountainHeader>
        <h1 ref={headingRef} tabIndex={-1} className="text-lg">
          {title}
        </h1>
        {current && (
          <div>
            <p className="text-xl font-semibold">{current.label}</p>
            {current.pointId !== null && (
              <h2 className="text-3xl leading-tight font-bold">
                {titleOf(current.pointId)}
              </h2>
            )}
          </div>
        )}
      </MountainHeader>

      <main className="mx-auto flex w-full max-w-xl grow flex-col gap-6 px-4 pt-2">
        <p role="status" className="sr-only">
          {announcement(state, outcomes, titleOf)}
        </p>

        <div>
          {/* Not atomic: a new notice must not read the others again. */}
          <div role="status" aria-atomic="false">
            {pausedText && <p className={NOTICE}>{pausedText}</p>}
            {canScreenTurnOff && (
              <p className={NOTICE}>
                Tu navegador no puede mantener la pantalla prendida. Tocala cada tanto para que no
                se bloquee.
              </p>
            )}
            {geoText && <p className={NOTICE}>{geoText}</p>}
          </div>

          <div className="relative">
            <TourMap
              label="Mapa con los puntos y tu posición"
              markers={markers}
              showPath
              highlightedId={current?.pointId}
              currentId={currentPointId(state)}
              heardIds={heardIds}
              position={lastFix}
            />
            {/* Over the map, next to its zoom: it arrives in the middle of the walk and must not move
                the buttons. */}
            <div role="status" className="absolute top-3 right-3 left-20">
              {downloadNotice && (
                <div className="flex items-start gap-2 rounded-base border border-line bg-surface shadow-float pl-3 leading-snug">
                  <p className="grow py-2">{downloadNotice}</p>
                  <button
                    type="button"
                    className="min-h-12 shrink-0 px-3 font-semibold underline"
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
            {/* Accuracy comes and goes: over the map it moves no button, and it is not announced
                because it would repeat all along the walk. */}
            {accuracyText && (
              <p className="pointer-events-none absolute inset-x-3 bottom-9 rounded-base border border-line bg-surface shadow-float px-2 py-1 leading-snug">
                {accuracyText}
              </p>
            )}
          </div>
        </div>

        <PointList
          points={points}
          state={state}
          outcomes={outcomes}
          heardIds={heardIds}
          onPlay={(pointId) => onEvent({ type: "user-play", pointId })}
        />

        {debug && (
          <DebugPanel
            points={points}
            state={state}
            lastFix={lastFix}
            onSimulateFix={onSimulateFix}
          />
        )}

        <LiveControls state={state} onEvent={onEvent} />
      </main>
    </>
  );
}
