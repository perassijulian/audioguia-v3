import type { EngineEvent, EngineState, PointId } from "../tour-engine";

export interface MainControl {
  label: "Pausar" | "Seguir";
  event: EngineEvent;
}

// Asked to sound, with no news from the audio element yet.
export function isStarting({ audio, resumedSincePause }: EngineState): boolean {
  const isResuming = audio.status === "paused" && resumedSincePause;
  return audio.status === "requested" || isResuming;
}

export function mainControl(state: EngineState): MainControl {
  const isStopped = state.userPaused || (state.audio.status === "paused" && !isStarting(state));
  return isStopped
    ? { label: "Seguir", event: { type: "user-resume" } }
    : { label: "Pausar", event: { type: "user-pause" } };
}

export interface PanelControl {
  label: MainControl["label"] | "Escuchar ahora" | "Tocá para escuchar" | "Reintentar";
  event: EngineEvent;
}

const play = (label: PanelControl["label"], pointId: PointId): PanelControl => ({
  label,
  event: { type: "user-play", pointId },
});

// The first one is the main one. `shownId` is the point that the panel names.
export function panelControls(state: EngineState, shownId: PointId | null): PanelControl[] {
  const { audio, userPaused } = state;
  // The notice of the paused tour asks to tap it, so it has to be there.
  const goOn: PanelControl[] = userPaused
    ? [{ label: "Seguir", event: { type: "user-resume" } }]
    : [];

  switch (audio.status) {
    case "idle":
      return shownId === null ? goOn : [...goOn, play("Escuchar ahora", shownId)];
    case "blocked":
      return [play("Tocá para escuchar", audio.pointId), ...goOn];
    case "failed":
      return [play("Reintentar", audio.pointId), ...goOn];
    default:
      return [mainControl(state)];
  }
}

export function formatTime(seconds: number | null): string {
  if (seconds === null) return "--:--";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
