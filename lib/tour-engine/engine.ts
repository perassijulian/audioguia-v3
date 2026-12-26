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

export function createEngine(
  points: readonly EnginePoint[],
  triggeredIds: readonly PointId[] = [],
): EngineState {
  return {
    points,
    geofence: createGeofence(),
    triggeredIds,
    pendingId: null,
    audio: { status: "idle" },
    userPaused: false,
    unconfirmedPauses: 0,
    resumedSincePause: false,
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
    state: {
      ...state,
      triggeredIds,
      audio: { status: "requested", pointId },
      unconfirmedPauses: 0,
    },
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

    case "audio-playing": {
      if (event.pointId !== currentPointId(state)) return unchanged;
      // Until the element confirms every pause, this event may predate the last one.
      const mayPredatePause = state.unconfirmedPauses > 0;
      return {
        state: {
          ...state,
          audio: { status: "playing", pointId: event.pointId },
          userPaused: state.userPaused && mayPredatePause,
        },
        actions: [],
      };
    }

    case "audio-paused": {
      if (event.pointId !== currentPointId(state)) return unchanged;
      const confirmsUserPause = state.unconfirmedPauses > 0;
      return {
        state: {
          ...state,
          // Changing src can emit a late pause from the previous audio.
          audio: isPlaying(state) ? { status: "paused", pointId: event.pointId } : audio,
          unconfirmedPauses: Math.max(0, state.unconfirmedPauses - 1),
          resumedSincePause: state.resumedSincePause && confirmsUserPause,
        },
        actions: [],
      };
    }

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

    case "user-pause": {
      // A resume still in flight reads as paused, so paused audio has to be paused again.
      if (
        audio.status !== "requested" &&
        audio.status !== "playing" &&
        audio.status !== "paused"
      ) {
        return { state: { ...state, userPaused: true }, actions: [] };
      }
      // The element emits no pause event when it was already paused.
      const isAlreadyPaused =
        !state.resumedSincePause && (audio.status === "paused" || state.unconfirmedPauses > 0);
      return {
        state: {
          ...state,
          userPaused: true,
          audio: { ...audio, status: "paused" },
          unconfirmedPauses: state.unconfirmedPauses + (isAlreadyPaused ? 0 : 1),
          resumedSincePause: false,
        },
        actions: [{ type: "pause" }],
      };
    }

    case "user-resume": {
      const resumed: EngineState = { ...state, userPaused: false };
      // A system pause while loading is ignored, so requested audio may need a resume too.
      return audio.status === "paused" || audio.status === "requested"
        ? { state: { ...resumed, resumedSincePause: true }, actions: [{ type: "resume" }] }
        : evaluateAutoTrigger(resumed);
    }
  }
}
