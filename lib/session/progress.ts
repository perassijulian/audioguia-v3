import type { PointId } from "../tour-engine";
import { isHeard } from "./session";
import type { PointOutcomes, TourSession } from "./session";

function readHeardIds(raw: string): unknown {
  try {
    const saved: unknown = JSON.parse(raw);
    return typeof saved === "object" && saved !== null && "heardIds" in saved
      ? saved.heardIds
      : null;
  } catch {
    return null;
  }
}

export function parseProgress(raw: string | null, pointIds: readonly PointId[]): PointId[] {
  const heardIds = raw === null ? null : readHeardIds(raw);
  if (!Array.isArray(heardIds) || !heardIds.every((id) => typeof id === "string")) return [];
  return pointIds.filter((id) => heardIds.includes(id));
}

export function serializeProgress(heardIds: readonly PointId[]): string {
  return JSON.stringify({ heardIds });
}

export function heardIdsIn(outcomes: PointOutcomes): PointId[] {
  return Object.keys(outcomes).filter((id) => isHeard(outcomes[id]));
}

export function onHeardChange(
  session: TourSession,
  save: (heardIds: PointId[]) => void,
): () => void {
  let lastOutcomes = session.getOutcomes();
  return session.subscribe(() => {
    const outcomes = session.getOutcomes();
    if (outcomes === lastOutcomes) return;
    lastOutcomes = outcomes;
    save(heardIdsIn(outcomes));
  });
}
