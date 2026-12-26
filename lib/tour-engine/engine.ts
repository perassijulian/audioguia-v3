import { confirmedInside, createGeofence, updateGeofence } from "./geofence";
import type {
  AudioStatus,
  EngineAction,
  EngineEvent,
  EnginePoint,
  EngineState,
  PointId,
} from "./types";

interface StepResult {
  state: EngineState;
  actions: EngineAction[];
}

export function createEngine(points: readonly EnginePoint[]): EngineState {
  return {
    points,
    geofence: createGeofence(),
    triggeredIds: [],
    pendingId: null,
    audio: { status: "idle" },
    userPaused: false,
  };
}

export function isPlaying(state: EngineState): boolean {
  return state.audio.status === "playing";
}

export function currentPointId(state: EngineState): PointId | null {
  return state.audio.status === "idle" ? null : state.audio.pointId;
}

function isBusy({ status }: AudioStatus): boolean {
  return status === "requested" || status === "playing" || status === "paused";
}

function requestPlay(state: EngineState, pointId: PointId): StepResult {
  const triggeredIds = state.triggeredIds.includes(pointId)
    ? state.triggeredIds
    : [...state.triggeredIds, pointId];

  return {
    state: { ...state, triggeredIds, audio: { status: "requested", pointId } },
    actions: [{ type: "play", pointId }],
  };
}

function evaluateAutoTrigger(state: EngineState): StepResult {
  const candidate =
    confirmedInside(state.geofence).find((id) => !state.triggeredIds.includes(id)) ?? null;

  if (candidate === null || isBusy(state.audio) || state.userPaused) {
    return { state: { ...state, pendingId: candidate }, actions: [] };
  }

  return requestPlay({ ...state, pendingId: null }, candidate);
}

export function step(state: EngineState, event: EngineEvent): StepResult {
  const unchanged: StepResult = { state, actions: [] };
  const { audio } = state;

  switch (event.type) {
    case "position":
      return evaluateAutoTrigger({
        ...state,
        geofence: updateGeofence(state.geofence, state.points, event.fix),
      });

    case "audio-playing":
      if (event.pointId !== currentPointId(state)) return unchanged;
      return {
        state: { ...state, audio: { status: "playing", pointId: event.pointId } },
        actions: [],
      };

    case "audio-paused":
      // Changing src can emit a late pause from the previous audio.
      if (event.pointId !== currentPointId(state) || !isPlaying(state)) return unchanged;
      return {
        state: { ...state, audio: { status: "paused", pointId: event.pointId } },
        actions: [],
      };

    case "audio-ended":
      if (event.pointId !== currentPointId(state)) return unchanged;
      return evaluateAutoTrigger({ ...state, audio: { status: "idle" } });

    case "audio-blocked":
      if (event.pointId !== currentPointId(state)) return unchanged;
      return evaluateAutoTrigger({
        ...state,
        audio: { status: "blocked", pointId: event.pointId },
      });

    case "audio-failed":
      if (event.pointId !== currentPointId(state)) return unchanged;
      return evaluateAutoTrigger({
        ...state,
        audio: { status: "failed", pointId: event.pointId },
      });

    case "user-play":
      if (!state.points.some((point) => point.id === event.pointId)) return unchanged;
      return requestPlay(
        {
          ...state,
          userPaused: false,
          pendingId: state.pendingId === event.pointId ? null : state.pendingId,
        },
        event.pointId,
      );

    case "user-pause":
      // A resume still in flight reads as paused, so paused audio has to be paused again.
      if (
        audio.status !== "requested" &&
        audio.status !== "playing" &&
        audio.status !== "paused"
      ) {
        return { state: { ...state, userPaused: true }, actions: [] };
      }
      return {
        state: { ...state, userPaused: true, audio: { ...audio, status: "paused" } },
        actions: [{ type: "pause" }],
      };

    case "user-resume": {
      const resumed: EngineState = { ...state, userPaused: false };
      return audio.status === "paused"
        ? { state: resumed, actions: [{ type: "resume" }] }
        : evaluateAutoTrigger(resumed);
    }
  }
}
