import { useRef } from "react";
import { mainControl } from "@/lib/session/playback";
import type { EngineEvent, EngineState } from "@/lib/tour-engine";

const BIG_BUTTON =
  "flex min-h-16 w-full items-center justify-center gap-3 rounded-xl border-2 px-4 text-xl font-bold";
const PRIMARY = `${BIG_BUTTON} border-beacon bg-beacon text-white`;
const SECONDARY = `${BIG_BUTTON} border-channel bg-surface`;

const ICON_PATH = {
  Pausar: "M6 4h4v16H6zM14 4h4v16h-4z",
  Seguir: "M7 4l13 8-13 8z",
} as const;

interface LiveControlsProps {
  state: EngineState;
  onEvent: (event: EngineEvent) => void;
}

export function LiveControls({ state, onEvent }: LiveControlsProps) {
  const mainButtonRef = useRef<HTMLButtonElement>(null);
  const { audio } = state;
  const { label, event } = mainControl(state);
  const needsTap = audio.status === "blocked" || audio.status === "failed";

  return (
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t-2 border-line bg-background p-4">
      {needsTap && (
        <button
          type="button"
          className={PRIMARY}
          onClick={() => {
            // This button goes away with the tap, and the focus would go with it.
            mainButtonRef.current?.focus();
            onEvent({ type: "user-play", pointId: audio.pointId });
          }}
        >
          {audio.status === "blocked" ? "Tocá para escuchar" : "Reintentar"}
        </button>
      )}
      <button
        ref={mainButtonRef}
        type="button"
        className={needsTap ? SECONDARY : PRIMARY}
        onClick={() => onEvent(event)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 fill-current">
          <path d={ICON_PATH[label]} />
        </svg>
        {label}
      </button>
    </div>
  );
}
