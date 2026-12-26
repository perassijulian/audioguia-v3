"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveTourData } from "@/app/recorridos/[slug]/en-vivo/page";
import { watchPosition } from "@/lib/browser/geolocation";
import type { GeoError } from "@/lib/browser/geolocation";
import { createScreenWakeLock } from "@/lib/browser/wake-lock";
import type { WakeLockResult } from "@/lib/browser/wake-lock";
import { pauseNotice } from "@/lib/session/pause-notice";
import { currentPointId, isPlaying } from "@/lib/tour-engine";
import type { EngineEvent, EngineState, PointId, PositionFix } from "@/lib/tour-engine";
import { DebugPanel } from "./DebugPanel";
import { useTourSession } from "./useTourSession";
import type { PlayablePoint } from "./useTourSession";

const BUTTON = "min-h-12 rounded-lg border px-4 py-2 font-medium disabled:opacity-50";
const PRIMARY_BUTTON =
  "min-h-16 w-full rounded-lg bg-foreground px-4 py-3 text-xl font-semibold text-background disabled:opacity-50";
const NOTICE = "rounded-lg border border-amber-600 p-3";

function toPlayablePoints(points: LiveTourData["points"]): PlayablePoint[] {
  return points.flatMap(({ id, lat, lng, radiusM, audioSrc }) =>
    audioSrc === null ? [] : [{ id, lat, lng, radiusM, audioSrc }],
  );
}

function pointStatus(state: EngineState, heardIds: readonly PointId[], id: PointId) {
  if (currentPointId(state) === id) {
    if (isPlaying(state)) return "Sonando";
    if (state.audio.status === "paused") return "En pausa";
  }
  if (state.pendingId === id) return "Pendiente";
  return heardIds.includes(id) ? "Ya sonó" : null;
}

export function LiveTour({ title, debug, points }: LiveTourData) {
  const { audioRef, live, state, heardIds } = useTourSession(toPlayablePoints(points));
  const [hasStarted, setHasStarted] = useState(false);
  const [wakeLockResult, setWakeLockResult] = useState<WakeLockResult | null>(null);
  const [geoError, setGeoError] = useState<GeoError | null>(null);
  const [lastFix, setLastFix] = useState<PositionFix | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  const dispatch = (event: EngineEvent) => live?.session.dispatch(event);

  const receiveFix = (fix: PositionFix) => {
    setLastFix(fix);
    dispatch({ type: "position", fix });
  };

  const start = () => {
    if (!live) return;

    // Unlocking has to happen inside the tap, so nothing can be awaited before it.
    void live.player.unlock();
    const wakeLock = createScreenWakeLock();
    void wakeLock.acquire().then(setWakeLockResult);
    const stopWatching = watchPosition((fix) => {
      setGeoError(null);
      receiveFix(fix);
    }, setGeoError);

    stopRef.current = () => {
      stopWatching();
      void wakeLock.release();
    };
    setHasStarted(true);
  };

  const { audio } = state;
  const pausedText = pauseNotice(state);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-4">
      <audio ref={audioRef} preload="auto" playsInline />
      <h1 className="text-2xl font-bold">{title}</h1>

      {!hasStarted && (
        <>
          <p>Mantené la pantalla prendida durante el recorrido.</p>
          <button type="button" className={PRIMARY_BUTTON} disabled={!live} onClick={start}>
            Empezar
          </button>
        </>
      )}

      {hasStarted && (
        <>
          <div role="status" className="flex flex-col gap-2 empty:hidden">
            {pausedText && <p className={NOTICE}>{pausedText}</p>}
            {(wakeLockResult === "unsupported" || wakeLockResult === "denied") && (
              <p className={NOTICE}>
                Tu navegador no puede mantener la pantalla prendida. Tocala cada tanto para que no
                se bloquee.
              </p>
            )}
            {geoError === "timeout" && <p className={NOTICE}>Buscando señal de GPS...</p>}
            {geoError !== null && geoError !== "timeout" && (
              <p className={NOTICE}>
                No pudimos usar tu ubicación. Podés reproducir cada punto a mano.
              </p>
            )}
            {audio.status === "failed" && <p className={NOTICE}>No se pudo cargar el audio.</p>}
          </div>

          {audio.status === "blocked" && (
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => dispatch({ type: "user-play", pointId: audio.pointId })}
            >
              Tocá para escuchar
            </button>
          )}
          {audio.status === "failed" && (
            <button
              type="button"
              className={BUTTON}
              onClick={() => dispatch({ type: "user-play", pointId: audio.pointId })}
            >
              Reintentar
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={BUTTON}
              onClick={() => dispatch({ type: "user-pause" })}
            >
              Pausar
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => dispatch({ type: "user-resume" })}
            >
              Seguir
            </button>
          </div>

          <ol className="flex flex-col gap-2">
            {points.map((point) => {
              const hasAudio = point.audioSrc !== null;
              const status = hasAudio ? pointStatus(state, heardIds, point.id) : "Sin audio";
              return (
                <li
                  key={point.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3"
                >
                  <div>
                    <p className="font-medium">{point.title}</p>
                    {status && <p className="text-sm">{status}</p>}
                  </div>
                  <button
                    type="button"
                    className={BUTTON}
                    aria-label={`Escuchar ${point.title}`}
                    disabled={!hasAudio}
                    onClick={() => dispatch({ type: "user-play", pointId: point.id })}
                  >
                    Escuchar
                  </button>
                </li>
              );
            })}
          </ol>

          {debug && (
            <DebugPanel points={points} state={state} lastFix={lastFix} onSimulateFix={receiveFix} />
          )}
        </>
      )}
    </main>
  );
}
