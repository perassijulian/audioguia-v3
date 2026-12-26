import { useCallback, useState, useSyncExternalStore } from "react";
import { createAudioPlayer } from "@/lib/browser/audio-player";
import type { AudioPlayer } from "@/lib/browser/audio-player";
import { createTourSession } from "@/lib/session/session";
import type { TourSession } from "@/lib/session/session";
import { createEngine, currentPointId, isPlaying } from "@/lib/tour-engine";
import type { EnginePoint, PointId } from "@/lib/tour-engine";

export interface PlayablePoint extends EnginePoint {
  audioSrc: string;
}

interface LiveSession {
  session: TourSession;
  player: AudioPlayer;
}

const subscribeToNothing = () => () => {};

export function useTourSession(points: readonly PlayablePoint[]) {
  const [initialPoints] = useState(points);
  const [initialState] = useState(() => createEngine(initialPoints));
  const [live, setLive] = useState<LiveSession | null>(null);
  const [heardIds, setHeardIds] = useState<readonly PointId[]>([]);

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

      session.subscribe(() => {
        const state = session.getState();
        const playingId = isPlaying(state) ? currentPointId(state) : null;
        if (playingId === null) return;
        setHeardIds((ids) => (ids.includes(playingId) ? ids : [...ids, playingId]));
      });

      setLive({ session, player });
      return () => session.dispose();
    },
    [initialPoints],
  );

  const getInitialState = () => initialState;
  const state = useSyncExternalStore(
    live?.session.subscribe ?? subscribeToNothing,
    live?.session.getState ?? getInitialState,
    getInitialState,
  );

  return { audioRef, live, state, heardIds };
}
