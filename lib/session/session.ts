import type { AudioPlayer, AudioPlayerEvent } from "../browser/audio-player";
import { createEngine, step } from "../tour-engine";
import type { EngineAction, EngineEvent, EnginePoint, EngineState, PointId } from "../tour-engine";

export interface TourSession {
  getState(): EngineState;
  dispatch(event: EngineEvent): void;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

export function createTourSession({
  points,
  srcFor,
  createPlayer,
}: {
  points: readonly EnginePoint[];
  srcFor: (pointId: PointId) => string;
  createPlayer: (onEvent: (event: AudioPlayerEvent) => void) => AudioPlayer;
}): TourSession {
  let state = createEngine(points);
  const listeners = new Set<() => void>();

  const perform = (action: EngineAction) => {
    switch (action.type) {
      case "play":
        return player.play(action.pointId, srcFor(action.pointId));
      case "pause":
        return player.pause();
      case "resume":
        return player.resume();
    }
  };

  const dispatch = (event: EngineEvent) => {
    const result = step(state, event);
    state = result.state;
    result.actions.forEach(perform);
    listeners.forEach((listener) => listener());
  };

  const player = createPlayer(dispatch);

  return {
    getState: () => state,
    dispatch,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      listeners.clear();
      player.dispose();
    },
  };
}
