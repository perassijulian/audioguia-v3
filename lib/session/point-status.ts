import { currentPointId, isPlaying } from "../tour-engine";
import type { EngineState, PointId } from "../tour-engine";
import { isStarting } from "./playback";
import type { PointOutcomes } from "./session";

export function pointStatus(
  state: EngineState,
  outcomes: PointOutcomes,
  id: PointId,
): string | null {
  // Playing clears the mark, so a failed point has not sounded since it failed.
  if (outcomes[id] === "failed") return "No se pudo reproducir";
  if (currentPointId(state) === id) {
    if (isStarting(state)) return "Cargando...";
    if (isPlaying(state)) return "Sonando";
    if (state.audio.status === "paused") return "En pausa";
  }
  if (state.pendingId === id) return "Pendiente";
  return outcomes[id] === "heard" ? "Ya sonó" : null;
}
