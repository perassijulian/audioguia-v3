import type { GeofenceState } from "./geofence";

export type PointId = string;

export interface EnginePoint {
  id: PointId;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface PositionFix {
  lat: number;
  lng: number;
  accuracyM: number;
  timestampMs: number;
}

export type EngineEvent =
  | { type: "position"; fix: PositionFix }
  | { type: "audio-playing"; pointId: PointId }
  | { type: "audio-paused"; pointId: PointId }
  | { type: "audio-ended"; pointId: PointId }
  | { type: "audio-blocked"; pointId: PointId }
  | { type: "audio-failed"; pointId: PointId }
  | { type: "user-play"; pointId: PointId }
  | { type: "user-pause" }
  | { type: "user-resume" };

export type EngineAction =
  | { type: "play"; pointId: PointId }
  | { type: "pause" }
  | { type: "resume" };

export type AudioStatus =
  | { status: "idle" }
  | { status: "requested" | "playing" | "paused" | "blocked" | "failed"; pointId: PointId };

export interface EngineState {
  points: readonly EnginePoint[];
  geofence: GeofenceState;
  triggeredIds: readonly PointId[];
  pendingId: PointId | null;
  audio: AudioStatus;
  userPaused: boolean;
  unconfirmedPauses: number;
  resumedSincePause: boolean;
}
