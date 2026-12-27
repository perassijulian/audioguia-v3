import { Button } from "@/components/ui/Button";
import type { AudioTimeline } from "@/lib/browser/audio-player";

const SKIP_S = 15;
const FORWARD_ICON = "M12 4a8 8 0 1 0 8 8M12 1l4 3-4 3";

interface SkipButtonProps {
  timeline: AudioTimeline;
  isForward?: boolean;
}

export function SkipButton({ timeline, isForward = false }: SkipButtonProps) {
  return (
    <Button
      variant="round"
      aria-label={`${isForward ? "Adelantar" : "Retroceder"} ${SKIP_S} segundos`}
      onClick={() => timeline.skip(isForward ? SKIP_S : -SKIP_S)}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8">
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
