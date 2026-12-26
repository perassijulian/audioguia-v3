import { useEffect, useMemo, useRef } from "react";
import type { LiveTourData } from "@/app/recorridos/[slug]/en-vivo/page";
import { TourMap } from "@/components/map/TourMap";
import { MountainHeader } from "@/components/tour/MountainHeader";
import type { GeoError } from "@/lib/browser/geolocation";
import { accuracyNotice, geoNotice } from "@/lib/session/geo-notice";
import { announcement, headline } from "@/lib/session/headline";
import { pauseNotice } from "@/lib/session/pause-notice";
import type { PointOutcomes } from "@/lib/session/session";
import type { EngineEvent, EngineState, PointId, PositionFix } from "@/lib/tour-engine";
import { DebugPanel } from "./DebugPanel";
import { LiveControls } from "./LiveControls";
import { PointList } from "./PointList";

const NOTICE = "mb-3 border-l-8 border-beacon bg-surface p-3 text-lg";

interface LiveViewProps {
  title: string;
  points: LiveTourData["points"];
  debug: boolean;
  state: EngineState;
  outcomes: PointOutcomes;
  geoError: GeoError | null;
  lastFix: PositionFix | null;
  canScreenTurnOff: boolean;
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
  const current = headline(state);
  const pausedText = pauseNotice(state);
  const geoText = geoNotice(geoError, lastFix);
  const accuracyText = geoText === null ? accuracyNotice(lastFix) : null;
  const heardIds = points.map(({ id }) => id).filter((id) => outcomes[id] === "heard");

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
              <h2 className="font-display text-5xl leading-none font-bold">
                {titleOf(current.pointId)}
              </h2>
            )}
          </div>
        )}
      </MountainHeader>

      <main className="mx-auto flex w-full max-w-xl grow flex-col gap-6 px-4 pt-2">
        <p role="status" className="sr-only">
          {announcement(state, titleOf)}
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
          {/* Accuracy comes and goes: announcing it would repeat it all along the walk. */}
          {accuracyText && <p className={NOTICE}>{accuracyText}</p>}

          <TourMap
            label="Mapa con los puntos y tu posición"
            markers={markers}
            showPath
            activeId={current?.pointId}
            heardIds={heardIds}
            position={lastFix}
          />
        </div>

        <PointList
          points={points}
          state={state}
          outcomes={outcomes}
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
