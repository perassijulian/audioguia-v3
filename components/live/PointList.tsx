import type { LiveTourData } from "@/app/recorridos/[slug]/en-vivo/page";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { pointStatus } from "@/lib/session/point-status";
import type { PointOutcomes } from "@/lib/session/session";
import { currentPointId } from "@/lib/tour-engine";
import type { EngineState, PointId } from "@/lib/tour-engine";

interface PointListProps {
  points: LiveTourData["points"];
  state: EngineState;
  outcomes: PointOutcomes;
  onPlay: (pointId: PointId) => void;
}

export function PointList({ points, state, outcomes, onPlay }: PointListProps) {
  return (
    <section aria-labelledby="puntos" className="flex flex-col gap-3">
      <h2 id="puntos" className="font-display text-3xl font-semibold">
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
              className="flex items-center gap-3 rounded-xl border-2 border-line bg-surface p-3 aria-[current=true]:border-beacon"
            >
              <NumberBadge number={i + 1} />
              <div className="min-w-0 grow">
                <h3 className="font-display text-2xl leading-tight font-semibold">{title}</h3>
                {status && <p className="text-lg text-muted">{status}</p>}
              </div>
              <button
                type="button"
                className="min-h-12 shrink-0 scroll-mb-20 rounded-lg border-2 border-channel px-4 text-lg font-semibold disabled:opacity-50"
                aria-label={`Escuchar ${title}`}
                disabled={!hasAudio}
                onClick={() => onPlay(id)}
              >
                Escuchar
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
