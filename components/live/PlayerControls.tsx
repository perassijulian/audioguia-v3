import { Button } from "@/components/ui/Button";
import type { AudioTimeline } from "@/lib/browser/audio-player";
import { areClearAsIcons, panelControls } from "@/lib/session/playback";
import type { EngineEvent, EngineState, PointId } from "@/lib/tour-engine";
import { PlaybackIcon } from "./PlaybackIcon";
import { SkipButton } from "./SkipButton";

interface PlayerControlsProps {
  state: EngineState;
  /** The point that the panel names. */
  shownId: PointId | null;
  /** `null` when no audio can be moved. */
  timeline: AudioTimeline | null;
  onEvent: (event: EngineEvent) => void;
}

// What makes it sound or stop, next to the title if it is clear without a text.
export function PlayerControls({ state, shownId, timeline, onEvent }: PlayerControlsProps) {
  const controls = panelControls(state, shownId);
  const [main, ...others] = controls;
  if (main === undefined) return null;

  const isIconOnly = areClearAsIcons(state, controls);
  const mainLook = isIconOnly
    ? ({ variant: "roundPrimary", "aria-label": main.label } as const)
    : ({ variant: "primary", className: "grow" } as const);

  return (
    <div
      // With texts they go under the title, in their own line, unless the phone is on its side.
      className={`flex shrink-0 items-center gap-2 ${isIconOnly ? "" : "basis-full flex-wrap sm:basis-auto"}`}
    >
      {/* Before the main one, which stays at the edge: when the audio ends, one more tap here must not play
          the next point. */}
      {timeline && <SkipButton isForward timeline={timeline} />}
      {/* Always the same button, whatever it says: it keeps the focus after the tap. */}
      <Button {...mainLook} onClick={() => onEvent(main.event)}>
        <PlaybackIcon isPause={main.label === "Pausar"} className="size-7" />
        {!isIconOnly && main.label}
      </Button>
      {others.map(({ label, event }) => (
        <Button key={label} variant="secondary" className="grow" onClick={() => onEvent(event)}>
          {label}
        </Button>
      ))}
    </div>
  );
}
