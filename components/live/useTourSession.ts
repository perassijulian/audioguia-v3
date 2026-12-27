import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createAudioPlayer } from "@/lib/browser/audio-player";
import type { AudioTimeline } from "@/lib/browser/audio-player";
import { createTourSession, NO_OUTCOMES } from "@/lib/session/session";
import type { TourSession } from "@/lib/session/session";
import type { EnginePoint, EngineState, PointId } from "@/lib/tour-engine";

export interface PlayablePoint extends EnginePoint {
  audioSrc: string;
}

interface StartedTour {
  session: TourSession;
  timeline: AudioTimeline;
}

const subscribeToNothing = () => () => {};
const getNoState = () => null;
const getNoOutcomes = () => NO_OUTCOMES;

// The session starts with the tap, when it is known which points were already heard. The audio
// element is there from the beginning and is never recreated.
export function useTourSession(points: readonly PlayablePoint[]) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState<StartedTour | null>(null);
  const session = started?.session ?? null;

  useEffect(() => () => session?.dispose(), [session]);

  // Call it inside the tap: the browser only lets the audio be unlocked there.
  const startSession = (heardIds: readonly PointId[]): TourSession | null => {
    const el = audioRef.current;
    if (el === null) return null;

    const srcById = new Map(points.map(({ id, audioSrc }) => [id, audioSrc]));
    let player!: ReturnType<typeof createAudioPlayer>;
    const newSession = createTourSession({
      points,
      heardIds,
      srcFor: (pointId) => srcById.get(pointId) ?? "",
      createPlayer: (onEvent) => {
        player = createAudioPlayer(el, onEvent);
        return player;
      },
    });
    void player.unlock();
    setStarted({ session: newSession, timeline: player });
    return newSession;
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

  return { audioRef, session, timeline: started?.timeline ?? null, startSession, state, outcomes };
}
