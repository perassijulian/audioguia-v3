import type { AudioPlayer, AudioPlayerEvent } from "../browser/audio-player";
import { createEngine, currentPointId, step } from "../tour-engine";
import type { EngineAction, EngineEvent, EnginePoint, EngineState, PointId } from "../tour-engine";

export type PointOutcome = "heard" | "failed" | "heard-and-failed";
export type PointOutcomes = Readonly<Partial<Record<PointId, PointOutcome>>>;

export const NO_OUTCOMES: PointOutcomes = {};

export interface TourSession {
  getState(): EngineState;
  getOutcomes(): PointOutcomes;
  dispatch(event: EngineEvent): void;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}

export function isHeard(outcome: PointOutcome | undefined): boolean {
  return outcome === "heard" || outcome === "heard-and-failed";
}

function outcomeOf(event: EngineEvent, previous: PointOutcome | undefined): PointOutcome | null {
  switch (event.type) {
    case "audio-playing":
    // Also without having sounded: it can be taken to its end while paused.
    case "audio-ended":
      return "heard";
    case "audio-blocked":
    case "audio-failed":
      return isHeard(previous) ? "heard-and-failed" : "failed";
    default:
      return null;
  }
}

// Reads the event and not the next state: when an audio fails, the engine may already be on the
// pending point by the end of that same step.
function recordOutcome(
  outcomes: PointOutcomes,
  state: EngineState,
  event: EngineEvent,
): PointOutcomes {
  const currentId = currentPointId(state);
  if (currentId === null || !("pointId" in event) || event.pointId !== currentId) return outcomes;
  const outcome = outcomeOf(event, outcomes[currentId]);
  if (outcome === null || outcomes[currentId] === outcome) return outcomes;
  return { ...outcomes, [currentId]: outcome };
}

export function createTourSession({
  points,
  heardIds = [],
  srcFor,
  createPlayer,
}: {
  points: readonly EnginePoint[];
  heardIds?: readonly PointId[];
  srcFor: (pointId: PointId) => string;
  createPlayer: (onEvent: (event: AudioPlayerEvent) => void) => AudioPlayer;
}): TourSession {
  let state = createEngine(points, heardIds);
  let outcomes: PointOutcomes = Object.fromEntries(heardIds.map((id) => [id, "heard"] as const));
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
    outcomes = recordOutcome(outcomes, state, event);
    const result = step(state, event);
    state = result.state;
    result.actions.forEach(perform);
    listeners.forEach((listener) => listener());
  };

  const player = createPlayer(dispatch);

  return {
    getState: () => state,
    getOutcomes: () => outcomes,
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
