import { Button } from "@/components/ui/Button";
import type { LiveTourData } from "@/lib/content/live-tour";
import { distanceM } from "@/lib/geo/distance";
import type { LatLng } from "@/lib/geo/distance";
import { MAX_ACCURACY_M, REQUIRED_CONSECUTIVE_FIXES } from "@/lib/tour-engine";
import type { EngineState, PositionFix } from "@/lib/tour-engine";

const SIMULATED_ACCURACY_M = 5;

interface DebugPanelProps {
  points: LiveTourData["points"];
  state: EngineState;
  lastFix: PositionFix | null;
  onSimulateFix: (fix: PositionFix) => void;
}

function describeAccuracy(fix: PositionFix | null): string {
  if (!fix) return "sin lecturas";
  const wasIgnored = fix.accuracyM > MAX_ACCURACY_M;
  return `${fix.accuracyM.toFixed(1)} m${wasIgnored ? " (ignorada)" : ""}`;
}

function simulatedFixAt({ lat, lng }: LatLng): PositionFix {
  return { lat, lng, accuracyM: SIMULATED_ACCURACY_M, timestampMs: Date.now() };
}

export function DebugPanel({ points, state, lastFix, onSimulateFix }: DebugPanelProps) {
  const simulateArrival = (point: LatLng) => {
    for (let count = 0; count < REQUIRED_CONSECUTIVE_FIXES; count += 1) {
      onSimulateFix(simulatedFixAt(point));
    }
  };

  return (
    <details className="rounded-base border border-dashed border-line px-3 font-mono text-sm">
      <summary className="min-h-12 content-center font-bold">Debug</summary>
      <p>Precisión: {describeAccuracy(lastFix)}</p>
      <p>audio.status: {state.audio.status}</p>
      <p>pendingId: {state.pendingId ?? "ninguno"}</p>
      <ul className="flex flex-col gap-2 py-2">
        {points.map((point) => (
          <li key={point.id} className="flex items-center justify-between gap-3">
            <span>
              {point.title}: {lastFix ? `${Math.round(distanceM(point, lastFix))} m` : "sin distancia"}
            </span>
            <Button
              variant="secondary"
              className="scroll-mb-20"
              aria-label={`Simular llegada a ${point.title}`}
              onClick={() => simulateArrival(point)}
            >
              Simular llegada
            </Button>
          </li>
        ))}
      </ul>
    </details>
  );
}
