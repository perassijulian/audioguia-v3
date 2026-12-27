import type { LiveTourData } from "@/lib/content/live-tour";
import { NumberBadge } from "@/components/tour/NumberBadge";
import { Button } from "@/components/ui/Button";
import { pointControl } from "@/lib/session/playback";
import { pointDetail, pointStage, pointStatus } from "@/lib/session/point-status";
import type { PointOutcomes } from "@/lib/session/session";
import { currentPointId } from "@/lib/tour-engine";
import type { EngineEvent, EngineState, PointId } from "@/lib/tour-engine";
import { PlaybackIcon } from "./PlaybackIcon";

interface PointListProps {
  points: LiveTourData["points"];
  state: EngineState;
  outcomes: PointOutcomes;
  heardIds: readonly PointId[];
  /** The point that the panel names. */
  shownId: PointId | null;
  onEvent: (event: EngineEvent) => void;
}

export function PointList({
  points,
  state,
  outcomes,
  heardIds,
  shownId,
  onEvent,
}: PointListProps) {
  const currentId = currentPointId(state);

  return (
    <section aria-labelledby="puntos">
      <h2 id="puntos" className="sr-only">
        Puntos
      </h2>
      <ol>
        {points.map(({ id, title, audioSrc, durationS }, i) => {
          const control = pointControl(state, id);
          return (
            <li
              key={id}
              aria-current={shownId === id ? "step" : undefined}
              className="flex min-h-15 items-center gap-3 border-b border-line/40 py-2 pr-3 pl-4 aria-[current=step]:bg-background"
            >
              <NumberBadge isSmall number={i + 1} stage={pointStage(id, currentId, heardIds)} />
              <div className="min-w-0 grow">
                <h3 className="text-[1.0625rem] leading-tight font-semibold">{title}</h3>
                <p className="text-sm text-muted">
                  {pointDetail(pointStatus(state, outcomes, id), durationS)}
                </p>
              </div>
              <Button
                variant="round"
                aria-label={`${control.label} ${title}`}
                disabled={audioSrc === null}
                onClick={() => onEvent(control.event)}
              >
                <span className="flex size-8.5 items-center justify-center rounded-full border-[1.5px]">
                  <PlaybackIcon isPause={control.label === "Pausar"} className="size-4.5" />
                </span>
              </Button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
