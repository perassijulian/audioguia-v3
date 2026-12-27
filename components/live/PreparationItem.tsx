const ICON_PATH = {
  location:
    "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
  screen:
    "M8.5 2.5h7A1.5 1.5 0 0 1 17 4v16a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20V4a1.5 1.5 0 0 1 1.5-1.5zM11 18h2",
  download: "M12 4v11M7 10.5l5 5 5-5M5 20h14",
  privacy:
    "M6.5 11h11a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-6A1.5 1.5 0 0 1 6.5 11zM8 11V8a4 4 0 0 1 8 0v3",
} as const;

interface PreparationItemProps {
  icon: keyof typeof ICON_PATH;
  children: React.ReactNode;
}

export function PreparationItem({ icon, children }: PreparationItemProps) {
  return (
    <li className="flex items-start gap-3 text-lg leading-snug">
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-7 shrink-0 fill-none stroke-channel stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
      >
        <path d={ICON_PATH[icon]} />
      </svg>
      <div className="min-w-0 grow">{children}</div>
    </li>
  );
}
