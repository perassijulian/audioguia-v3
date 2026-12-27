import type { ReactNode } from "react";
import { ALL, NEARBY } from "@/lib/home/tour-groups";
import type { CityFilter } from "@/lib/home/tour-groups";

interface TourFiltersProps {
  cities: CityFilter[];
  chosen: string;
  onChoose: (filter: string) => void;
}

// Without scripts the buttons would do nothing, and the list already has all the tours.
export function TourFilters({ cities, chosen, onChoose }: TourFiltersProps) {
  const filter = (id: string, content: ReactNode) => (
    <button
      key={id}
      type="button"
      aria-pressed={id === chosen}
      onClick={() => onChoose(id)}
      className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 text-[0.9375rem] font-semibold aria-pressed:border-channel aria-pressed:bg-channel aria-pressed:text-surface"
    >
      {content}
    </button>
  );

  return (
    <div
      role="group"
      aria-label="Qué recorridos ver"
      // The vertical padding leaves room for the focus ring, which the scroll would cut.
      className="flex scroll-px-4 [scrollbar-width:none] gap-2 overflow-x-auto px-4 py-2 noscript:hidden"
    >
      {filter(
        NEARBY,
        <>
          <LocateIcon />
          Cerca de mí
        </>,
      )}
      {filter(ALL, "Todos")}
      {cities.map(({ place, label }) => filter(place, label))}
    </div>
  );
}

function LocateIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className="-ml-1 size-5"
    >
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}
