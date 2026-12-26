import { useCallback, useState, useSyncExternalStore } from "react";
import { createAudioPlayer } from "@/lib/browser/audio-player";
import type { AudioPlayer } from "@/lib/browser/audio-player";
import { createTourSession, NO_OUTCOMES } from "@/lib/session/session";
import type { TourSession } from "@/lib/session/session";
import { createEngine } from "@/lib/tour-engine";
import type { EnginePoint } from "@/lib/tour-engine";

export interface PlayablePoint extends EnginePoint {
  audioSrc: string;
}

interface LiveSession {
  session: TourSession;
  player: AudioPlayer;
}

const subscribeToNothing = () => () => {};
const getNoOutcomes = () => NO_OUTCOMES;

export function useTourSession(points: readonly PlayablePoint[]) {
  const [initialPoints] = useState(points);
  const [initialState] = useState(() => createEngine(initialPoints));
  const [live, setLive] = useState<LiveSession | null>(null);

  const audioRef = useCallback(
    (el: HTMLAudioElement) => {
      const srcById = new Map(initialPoints.map(({ id, audioSrc }) => [id, audioSrc]));
      let player!: AudioPlayer;
      const session = createTourSession({
        points: initialPoints,
        srcFor: (pointId) => srcById.get(pointId) ?? "",
        createPlayer: (onEvent) => {
          player = createAudioPlayer(el, onEvent);
          return player;
        },
      });

      setLive({ session, player });
      return () => session.dispose();
    },
    [initialPoints],
  );

  const getInitialState = () => initialState;
  const subscribe = live?.session.subscribe ?? subscribeToNothing;
  const state = useSyncExternalStore(
    subscribe,
    live?.session.getState ?? getInitialState,
    getInitialState,
  );

  const outcomes = useSyncExternalStore(
    subscribe,
    live?.session.getOutcomes ?? getNoOutcomes,
    getNoOutcomes,
  );

  return { audioRef, live, state, outcomes };
}
