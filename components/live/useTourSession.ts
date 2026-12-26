import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createAudioPlayer } from "@/lib/browser/audio-player";
import type { AudioPlayer } from "@/lib/browser/audio-player";
import { createTourSession, NO_OUTCOMES } from "@/lib/session/session";
import type { TourSession } from "@/lib/session/session";
import type { EnginePoint, EngineState, PointId } from "@/lib/tour-engine";

export interface PlayablePoint extends EnginePoint {
  audioSrc: string;
}

const subscribeToNothing = () => () => {};
const getNoState = () => null;
const getNoOutcomes = () => NO_OUTCOMES;

// The session starts with the tap, when it is known which points were already heard. The audio
// element is there from the beginning and is never recreated.
export function useTourSession(points: readonly PlayablePoint[]) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [session, setSession] = useState<TourSession | null>(null);

  useEffect(() => () => session?.dispose(), [session]);

  // Call it inside the tap: the browser only lets the audio be unlocked there.
  const startSession = (heardIds: readonly PointId[]): TourSession | null => {
    const el = audioRef.current;
    if (el === null) return null;

    const srcById = new Map(points.map(({ id, audioSrc }) => [id, audioSrc]));
    let player!: AudioPlayer;
    const started = createTourSession({
      points,
      heardIds,
      srcFor: (pointId) => srcById.get(pointId) ?? "",
      createPlayer: (onEvent) => {
        player = createAudioPlayer(el, onEvent);
        return player;
      },
    });
    if (heardIds.length === 0) void player.unlock();
    setSession(started);
    return started;
  };

  const subscribe = session?.subscribe ?? subscribeToNothing;
  const state = useSyncExternalStore<EngineState | null>(
    subscribe,
    session?.getState ?? getNoState,
    getNoState,
  );
  const outcomes = useSyncExternalStore(
    subscribe,
    session?.getOutcomes ?? getNoOutcomes,
    getNoOutcomes,
  );

  return { audioRef, session, startSession, state, outcomes };
}
