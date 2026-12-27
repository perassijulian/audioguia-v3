import type { LiveTourData } from "@/lib/content/live-tour";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { Button } from "@/components/ui/Button";
import { pointStage, pointStatus } from "@/lib/session/point-status";
import type { PointOutcomes } from "@/lib/session/session";
import { currentPointId } from "@/lib/tour-engine";
import type { EngineState, PointId } from "@/lib/tour-engine";

interface PointListProps {
  points: LiveTourData["points"];
  state: EngineState;
  outcomes: PointOutcomes;
  activeId: PointId | null;
  heardIds: readonly PointId[];
  onPlay: (pointId: PointId) => void;
}

export function PointList({
  points,
  state,
  outcomes,
  activeId,
  heardIds,
  onPlay,
}: PointListProps) {
  return (
    <section aria-labelledby="puntos" className="flex flex-col gap-3">
      <h2 id="puntos" className="text-2xl font-bold">
        Puntos
      </h2>
      <ol className="flex flex-col gap-2">
        {points.map(({ id, title, audioSrc }, i) => {
          const hasAudio = audioSrc !== null;
          const status = hasAudio ? pointStatus(state, outcomes, id) : "Sin audio";
          return (
            <li
              key={id}
              aria-current={currentPointId(state) === id ? "true" : undefined}
              className="flex items-center gap-3 rounded-base border border-line bg-surface p-3 aria-[current=true]:border-beacon"
            >
              <NumberBadge number={i + 1} stage={pointStage(id, activeId, heardIds)} />
              <div className="min-w-0 grow">
                <h3 className="text-xl leading-tight font-semibold">{title}</h3>
                {status && <p className="text-lg text-muted">{status}</p>}
              </div>
              <Button
                variant="secondary"
                className="shrink-0 scroll-mb-20"
                aria-label={`Escuchar ${title}`}
                disabled={!hasAudio}
                onClick={() => onPlay(id)}
              >
                Escuchar
              </Button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
