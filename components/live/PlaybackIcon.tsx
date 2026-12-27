const PAUSE = "M6 4h4v16H6zM14 4h4v16h-4z";
const PLAY = "M7 4l13 8-13 8z";

export function PlaybackIcon({ isPause, className }: { isPause: boolean; className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 fill-current ${className}`}>
      <path d={isPause ? PAUSE : PLAY} />
    </svg>
  );
}
