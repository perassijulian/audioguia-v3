import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { AudioTimeline } from "@/lib/browser/audio-player";
import { formatTime } from "@/lib/session/playback";
import { SkipButton } from "./SkipButton";

export function SeekBar({ timeline }: { timeline: AudioTimeline }) {
  const { getProgress, subscribeToProgress, seekTo } = timeline;
  const { positionS, durationS } = useSyncExternalStore(
    subscribeToProgress,
    getProgress,
    getProgress,
  );
  const inputRef = useRef<HTMLInputElement>(null);
  const chosenRef = useRef<number | null>(null);
  const [chosenS, setChosenS] = useState<number | null>(null);

  // The audio moves when the bar is released: going over the end must not end the point.
  const settle = useCallback(() => {
    const targetS = chosenRef.current;
    if (targetS === null) return;
    chosenRef.current = null;
    setChosenS(null);
    seekTo(targetS);
  }, [seekTo]);

  // The `onChange` of React is the `input` event. This one is the release, also with the keyboard or a
  // screen reader. Browsers do not fire it when the bar returns to where it was, so the pointer
  // settles it too.
  useEffect(() => {
    const input = inputRef.current;
    input?.addEventListener("change", settle);
    return () => input?.removeEventListener("change", settle);
  }, [settle]);

  const shownS = Math.min(chosenS ?? positionS, durationS ?? Infinity);
  const shownText = formatTime(shownS);
  const durationText = formatTime(durationS);

  return (
    <div className="flex shrink-0 items-center gap-2.5 pr-4 pb-2 pl-2 text-sm font-semibold text-muted tabular-nums">
      <SkipButton timeline={timeline} />
      <span aria-hidden="true">{shownText}</span>
      <input
        ref={inputRef}
        type="range"
        aria-label="Posición del audio"
        aria-valuetext={durationS === null ? "Cargando" : `${shownText} de ${durationText}`}
        className="block h-11 min-w-0 grow accent-channel"
        min={0}
        // Rounded up: the bar moves by whole seconds and has to reach the end.
        max={Math.ceil(durationS ?? 1)}
        step={1}
        value={chosenS ?? Math.floor(positionS)}
        disabled={durationS === null}
        onChange={(event) => {
          const targetS = event.currentTarget.valueAsNumber;
          chosenRef.current = targetS;
          setChosenS(targetS);
        }}
        onPointerUp={settle}
        onPointerCancel={settle}
        onBlur={settle}
      />
      <span aria-hidden="true">{durationText}</span>
    </div>
  );
}
