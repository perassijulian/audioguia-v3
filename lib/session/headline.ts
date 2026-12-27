import type { AudioStatus, EnginePoint, EngineState, PointId } from "../tour-engine";
import { isStarting } from "./playback";
import { isHeard } from "./session";
import type { PointOutcomes } from "./session";

export interface Headline {
  label: string;
  pointId: PointId | null;
}

const LABEL_BY_STATUS: Readonly<Record<Exclude<AudioStatus["status"], "idle">, string>> = {
  requested: "Cargando...",
  playing: "Sonando",
  paused: "En pausa",
  blocked: "El navegador frenó el audio",
  failed: "No se pudo cargar el audio",
};

// The engine only holds points with audio, so one without it never waits here to be heard.
function nextPoint({ points }: EngineState, outcomes: PointOutcomes): Headline | null {
  if (points.length === 0) return null;

  const wasHeard = ({ id }: EnginePoint) => isHeard(outcomes[id]);
  const next = points[points.findLastIndex(wasHeard) + 1] ?? points.find((p) => !wasHeard(p));
  return next
    ? { label: "Próximo punto", pointId: next.id }
    : { label: "Ya pasaste por todos los puntos", pointId: null };
}

export function headline(state: EngineState, outcomes: PointOutcomes): Headline | null {
  const { audio, pendingId } = state;
  if (audio.status !== "idle") {
    const label = isStarting(state) ? LABEL_BY_STATUS.requested : LABEL_BY_STATUS[audio.status];
    return { label, pointId: audio.pointId };
  }
  if (pendingId !== null) return { label: "Llegaste a", pointId: pendingId };
  return nextPoint(state, outcomes);
}

export interface PanelText {
  /** The line under the title. Never empty: with a line less, the panel would move. */
  detail: string;
  /** What the point is, when that line does not say it. Only for who does not see the panel. */
  spokenLabel: string | null;
}

export function panelText(
  { audio, pendingId }: EngineState,
  label: string,
  walkingTexts: readonly (string | null)[],
): PanelText {
  // The label of the headline goes before the title, and this line goes after it.
  if (audio.status === "idle" && pendingId !== null) {
    return { detail: "Ya llegaste", spokenLabel: null };
  }
  const walkingText = walkingTexts.filter((text) => text !== null).join(" · ");
  return walkingText === ""
    ? { detail: label, spokenLabel: null }
    : { detail: walkingText, spokenLabel: label };
}

// Leaves out what depends on the position: at the edge of a radius it would repeat itself.
export function announcement(
  state: EngineState,
  outcomes: PointOutcomes,
  titleOf: (id: PointId) => string,
): string {
  const isPausedByHand = state.audio.status === "paused" && state.userPaused;
  if (isStarting(state) || isPausedByHand) return "";

  const current = headline({ ...state, pendingId: null }, outcomes);
  if (current === null) return "";
  return current.pointId === null ? current.label : `${current.label}: ${titleOf(current.pointId)}`;
}
