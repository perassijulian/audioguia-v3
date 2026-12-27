"use client";

import { useRef, useState } from "react";
import { readPosition } from "@/lib/browser/geolocation";
import type { LatLng } from "@/lib/geo/distance";
import { locationNotice } from "@/lib/home/location-notice";
import type { LocationStatus } from "@/lib/home/location-notice";
import { ALL, cityFilters, groupNearby, NEARBY, shownGroups } from "@/lib/home/tour-groups";
import type { PlacedTour } from "@/lib/home/tour-groups";
import type { RouteDrawing } from "@/lib/map/route-drawing";
import { TourCard } from "./TourCard";
import { TourFilters } from "./TourFilters";

export interface HomeTour extends PlacedTour {
  slug: string;
  title: string;
  description: string;
  facts: string;
  drawing: RouteDrawing;
  background: string | null;
}

interface Location {
  status: LocationStatus;
  position: LatLng | null;
}

export function HomeTours({ tours }: { tours: HomeTour[] }) {
  const [filter, setFilter] = useState(ALL);
  const [{ status, position }, setLocation] = useState<Location>({ status: "idle", position: null });
  // Not in the state: a second tap can come before React renders the first one.
  const isLocatingRef = useRef(false);

  const nearby = position === null ? [] : groupNearby(tours, position);
  const nearbyCount = nearby.reduce((total, group) => total + group.tours.length, 0);
  const notice = filter === NEARBY ? locationNotice(status, nearbyCount) : null;

  function locate() {
    if (isLocatingRef.current) return;
    isLocatingRef.current = true;
    // The list of the previous position stays while there is no answer.
    setLocation((previous) => ({ ...previous, status: "locating" }));

    const settle = (answer: Location) => {
      isLocatingRef.current = false;
      setLocation(answer);
    };
    readPosition(
      (found) => settle({ status: "located", position: found }),
      (error) => settle({ status: error, position: null }),
    );
  }

  function choose(chosen: string) {
    setFilter(chosen);
    // Coming back from another filter uses the position it had, and a second tap reads it again.
    if (chosen === NEARBY && (filter === NEARBY || position === null)) locate();
  }

  return (
    <>
      <div>
        <TourFilters cities={cityFilters(tours)} chosen={filter} onChoose={choose} />
        {/* Always there, so that a screen reader announces what appears in it. */}
        <div role="status">{notice && <p className="px-4 pt-2 text-muted">{notice}</p>}</div>
      </div>

      <div className="flex flex-col gap-8 px-4">
        {shownGroups(tours, filter, position).map(({ place, title, tours: grouped }, i) => (
          <section key={place} aria-labelledby={`grupo-${i + 1}`} className="flex flex-col gap-3">
            <h2
              id={`grupo-${i + 1}`}
              className="text-[0.9375rem] leading-5 font-semibold text-muted"
            >
              {title}
            </h2>
            <ol className="flex flex-col gap-7">
              {grouped.map((tour, j) => (
                <TourCard key={tour.slug} tour={tour} isFirst={i === 0 && j === 0} />
              ))}
            </ol>
          </section>
        ))}
      </div>
    </>
  );
}
