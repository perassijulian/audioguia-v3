export function NumberBadge({ number }: { number: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-beacon text-lg font-bold text-white"
    >
      {number}
    </span>
  );
}
