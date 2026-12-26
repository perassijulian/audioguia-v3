import type { EngineEvent, EngineState } from "../tour-engine";

export interface MainControl {
  label: "Pausar" | "Seguir";
  event: EngineEvent;
}

// Asked to sound, with no news from the audio element yet.
export function isStarting({ audio, userPaused, resumedSincePause }: EngineState): boolean {
  const isResuming = audio.status === "paused" && resumedSincePause && !userPaused;
  return audio.status === "requested" || isResuming;
}

export function mainControl(state: EngineState): MainControl {
  const isStopped = state.userPaused || (state.audio.status === "paused" && !isStarting(state));
  return isStopped
    ? { label: "Seguir", event: { type: "user-resume" } }
    : { label: "Pausar", event: { type: "user-pause" } };
}
