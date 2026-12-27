"use client";

import { useEffect, useRef, useState } from "react";
import type { LiveTourData } from "@/lib/content/live-tour";
import { watchPosition } from "@/lib/browser/geolocation";
import type { GeoError } from "@/lib/browser/geolocation";
import { createScreenWakeLock } from "@/lib/browser/wake-lock";
import type { WakeLockResult } from "@/lib/browser/wake-lock";
import { onHeardChange } from "@/lib/session/progress";
import { downloadFailureNotice } from "@/lib/session/offline-notice";
import type { PointId, PositionFix } from "@/lib/tour-engine";
import { LiveView } from "./LiveView";
import { Preparation } from "./Preparation";
import { useOfflineTour } from "./useOfflineTour";
import { useSavedProgress } from "./useSavedProgress";
import { useTourSession } from "./useTourSession";
import type { PlayablePoint } from "./useTourSession";

function toPlayablePoints(points: LiveTourData["points"]): PlayablePoint[] {
  return points.flatMap(({ id, lat, lng, radiusM, audioSrc }) =>
    audioSrc === null ? [] : [{ id, lat, lng, radiusM, audioSrc }],
  );
}

export function LiveTour({
  slug,
  title,
  debug,
  points,
  path,
  version,
}: LiveTourData & { version: string }) {
  const playablePoints = toPlayablePoints(points);
  const { audioRef, session, timeline, startSession, state, outcomes } =
    useTourSession(playablePoints);
  const progress = useSavedProgress(
    slug,
    playablePoints.map(({ id }) => id),
    session === null,
  );
  const offline = useOfflineTour(slug, version, points);
  const [startedDownloading, setStartedDownloading] = useState(false);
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

  const start = (heardIds: readonly PointId[]) => {
    // Unlocks the audio, which has to happen inside the tap: nothing can be awaited before it.
    const started = startSession(heardIds);
    if (started === null) return;

    setStartedDownloading(offline.status.type === "downloading");
    onHeardChange(started, progress.save);
    const wakeLock = createScreenWakeLock(setWakeLockResult);
    void wakeLock.acquire().then(setWakeLockResult);
    const stopWatching = watchPosition((fix) => {
      setGeoError(null);
      setLastFix(fix);
      started.dispatch({ type: "position", fix });
    }, setGeoError);

    stopRef.current = () => {
      stopWatching();
      void wakeLock.release();
    };
  };

  const startOver = () => {
    progress.clear();
    start([]);
  };

  const simulateFix = (fix: PositionFix) => {
    setGeoError(null);
    setLastFix(fix);
    session?.dispatch({ type: "position", fix });
  };

  return (
    <>
      {/* Outside both screens: the element unlocked by the tap has to survive the change. */}
      {/* The offline download reads the version from the HTML, and only an attribute is whole there. */}
      <audio ref={audioRef} data-tour-version={version} preload="auto" playsInline />
      {session !== null && timeline !== null && state !== null ? (
        <LiveView
          slug={slug}
          title={title}
          points={points}
          path={path}
          debug={debug}
          state={state}
          outcomes={outcomes}
          timeline={timeline}
          geoError={geoError}
          lastFix={lastFix}
          canScreenTurnOff={wakeLockResult === "unsupported" || wakeLockResult === "denied"}
          downloadNotice={startedDownloading ? downloadFailureNotice(offline.status.type) : null}
          onDismissDownloadNotice={() => setStartedDownloading(false)}
          onEvent={session.dispatch}
          onSimulateFix={simulateFix}
        />
      ) : (
        <Preparation
          slug={slug}
          title={title}
          heardCount={progress.heardIds.length}
          pointCount={playablePoints.length}
          isReady={progress.isRead}
          offlineStatus={offline.status}
          onDownload={offline.download}
          onStart={startOver}
          onContinue={() => start(progress.heardIds)}
        />
      )}
    </>
  );
}
