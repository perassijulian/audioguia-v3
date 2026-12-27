import type { EngineState } from "../tour-engine";

const PAUSED_BY_HAND =
  "Recorrido en pausa: las historias no arrancan solas. Para continuar, tocá el botón de reproducir.";

export function pauseNotice({ userPaused }: EngineState): string | null {
  return userPaused ? PAUSED_BY_HAND : null;
}
