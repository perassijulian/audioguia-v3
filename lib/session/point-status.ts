import { currentPointId, isPlaying } from "../tour-engine";
import type { EngineState, PointId } from "../tour-engine";
import { formatTime, isStarting } from "./playback";
import type { PointOutcomes } from "./session";

export type PointStage = "current" | "pending" | "heard";

export function pointStage(
  id: PointId,
  currentId: PointId | null,
  heardIds: readonly PointId[],
): PointStage {
  if (id === currentId) return "current";
  return heardIds.includes(id) ? "heard" : "pending";
}

export function pointStatus(
  state: EngineState,
  outcomes: PointOutcomes,
  id: PointId,
): string | null {
  const isCurrent = currentPointId(state) === id;
  if (isCurrent && isStarting(state)) return "Cargando...";
  // Playing clears the mark, so a failed point has not sounded since it failed.
  if (outcomes[id] === "failed" || outcomes[id] === "heard-and-failed") {
    return "No se pudo reproducir";
  }
  if (isCurrent) {
    if (isPlaying(state)) return "Sonando";
    if (state.audio.status === "paused") return "En pausa";
  }
  if (state.pendingId === id) return "Pendiente";
  return outcomes[id] === "heard" ? "Ya sonó" : null;
}

// The line under the title in the list. Without a duration, the point has no audio.
export function pointDetail(status: string | null, durationS: number | null): string {
  if (durationS === null) return "Sin audio";
  const length = formatTime(durationS);
  return status === null ? length : `${status} · ${length}`;
}
