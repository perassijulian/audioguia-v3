import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import { mainControl } from "@/lib/session/playback";
import type { EngineEvent, EngineState } from "@/lib/tour-engine";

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
    <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-line bg-background p-4">
      {needsTap && (
        <Button
          variant="primary"
          onClick={() => {
            // This button goes away with the tap, and the focus would go with it.
            mainButtonRef.current?.focus();
            onEvent({ type: "user-play", pointId: audio.pointId });
          }}
        >
          {audio.status === "blocked" ? "Tocá para escuchar" : "Reintentar"}
        </Button>
      )}
      <Button
        ref={mainButtonRef}
        variant={needsTap ? "secondary" : "primary"}
        onClick={() => onEvent(event)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-7 fill-current">
          <path d={ICON_PATH[label]} />
        </svg>
        {label}
      </Button>
    </div>
  );
}
