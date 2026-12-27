import { Button } from "@/components/ui/Button";
import type { AudioTimeline } from "@/lib/browser/audio-player";
import { areClearAsIcons, panelControls } from "@/lib/session/playback";
import type { EngineEvent, EngineState, PointId } from "@/lib/tour-engine";
import { SeekBar } from "./SeekBar";

const SKIP_S = 15;
const PAUSE_ICON = "M6 4h4v16H6zM14 4h4v16h-4z";
const PLAY_ICON = "M7 4l13 8-13 8z";
const FORWARD_ICON = "M12 4a8 8 0 1 0 8 8M12 1l4 3-4 3";

interface PlayerControlsProps {
  state: EngineState;
  /** The point that the panel names. */
  shownId: PointId | null;
  /** Only what makes it sound or stop, next to the title if it is clear without a text. */
  isCompact: boolean;
  timeline: AudioTimeline;
  onEvent: (event: EngineEvent) => void;
}

export function PlayerControls({
  state,
  shownId,
  isCompact,
  timeline,
  onEvent,
}: PlayerControlsProps) {
  const { audio } = state;
  const controls = panelControls(state, shownId);
  const [main, ...others] = controls;
  const isIconOnly = isCompact && areClearAsIcons(controls);
  const hasTimeline =
    audio.status === "requested" || audio.status === "playing" || audio.status === "paused";

  const mainLook =
    main && isIconOnly
      ? ({ variant: "roundPrimary", "aria-label": main.label } as const)
      : ({ variant: "primary", className: "grow" } as const);
  // With texts they go under the title, in their own line.
  const compactPlace = isIconOnly ? "" : "basis-full flex-wrap";

  return (
    <div
      className={
        // Positioned: the button that opens the compact panel goes behind these ones.
        isCompact ? `relative flex shrink-0 gap-2 ${compactPlace}` : "flex flex-col gap-2"
      }
    >
      {hasTimeline && !isCompact && <SeekBar key={audio.pointId} timeline={timeline} />}
      <div className={`flex items-center ${isCompact ? "grow gap-2" : "gap-4"}`}>
        {hasTimeline && !isCompact && (
          <SkipButton label={`Retroceder ${SKIP_S} segundos`} onSkip={() => timeline.skip(-SKIP_S)} />
        )}
        {/* Always the same button, whatever it says: it keeps the focus after the tap. */}
        {main && (
          <Button {...mainLook} onClick={() => onEvent(main.event)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 shrink-0 fill-current">
              <path d={main.label === "Pausar" ? PAUSE_ICON : PLAY_ICON} />
            </svg>
            {!isIconOnly && main.label}
          </Button>
        )}
        {hasTimeline && (
          <SkipButton
            isForward
            label={`Adelantar ${SKIP_S} segundos`}
            onSkip={() => timeline.skip(SKIP_S)}
          />
        )}
      </div>
      {others.map(({ label, event }) => (
        <Button
          key={label}
          variant="secondary"
          className={isCompact ? "grow" : ""}
          onClick={() => onEvent(event)}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}

interface SkipButtonProps {
  label: string;
  isForward?: boolean;
  onSkip: () => void;
}

function SkipButton({ label, isForward = false, onSkip }: SkipButtonProps) {
  return (
    <Button variant="round" aria-label={label} onClick={onSkip}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-9">
        <path
          d={FORWARD_ICON}
          transform={isForward ? undefined : "matrix(-1 0 0 1 24 0)"}
          className="fill-none stroke-current"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text x="12" y="15" textAnchor="middle" className="fill-current text-[8px] font-bold">
          {SKIP_S}
        </text>
      </svg>
    </Button>
  );
}
