"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveTourData } from "@/app/recorridos/[slug]/en-vivo/page";
import { watchPosition } from "@/lib/browser/geolocation";
import type { GeoError } from "@/lib/browser/geolocation";
import { createScreenWakeLock } from "@/lib/browser/wake-lock";
import type { WakeLockResult } from "@/lib/browser/wake-lock";
import type { EngineEvent, PositionFix } from "@/lib/tour-engine";
import { LiveView } from "./LiveView";
import { Preparation } from "./Preparation";
import { useTourSession } from "./useTourSession";
import type { PlayablePoint } from "./useTourSession";

function toPlayablePoints(points: LiveTourData["points"]): PlayablePoint[] {
  return points.flatMap(({ id, lat, lng, radiusM, audioSrc }) =>
    audioSrc === null ? [] : [{ id, lat, lng, radiusM, audioSrc }],
  );
}

export function LiveTour({ slug, title, debug, points }: LiveTourData) {
  const { audioRef, live, state, outcomes } = useTourSession(toPlayablePoints(points));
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
    const wakeLock = createScreenWakeLock(setWakeLockResult);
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

  return (
    <>
      {/* Outside both screens: the element unlocked by the tap has to survive the change. */}
      <audio ref={audioRef} preload="auto" playsInline />
      {hasStarted ? (
        <LiveView
          title={title}
          points={points}
          debug={debug}
          state={state}
          outcomes={outcomes}
          geoError={geoError}
          lastFix={lastFix}
          canScreenTurnOff={wakeLockResult === "unsupported" || wakeLockResult === "denied"}
          onEvent={dispatch}
          onSimulateFix={receiveFix}
        />
      ) : (
        <Preparation slug={slug} title={title} isReady={live !== null} onStart={start} />
      )}
    </>
  );
}
