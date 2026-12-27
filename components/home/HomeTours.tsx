"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { readPosition } from "@/lib/browser/geolocation";
import type { LatLng } from "@/lib/geo/distance";
import { locationNotice } from "@/lib/home/location-notice";
import type { LocationStatus } from "@/lib/home/location-notice";
import { groupTours } from "@/lib/home/tour-groups";
import type { PlacedTour } from "@/lib/home/tour-groups";
import { StartsMap } from "./StartsMap";
import { TourCard } from "./TourCard";

export interface HomeTour extends PlacedTour {
  slug: string;
  title: string;
  description: string;
  facts: string;
  image?: { src: string; alt: string };
}

interface View {
  status: LocationStatus;
  position: LatLng | null;
  /** The city chosen for the map. */
  mapPlace: string | null;
}

const BY_CITY: View = { status: "idle", position: null, mapPlace: null };

export function HomeTours({ tours }: { tours: HomeTour[] }) {
  const [{ status, position, mapPlace }, setView] = useState(BY_CITY);
  // Not in the state: a second tap can come before React renders the first one.
  const isLocatingRef = useRef(false);

  const groups = groupTours(tours, position);
  const nearbyCount = groups.find(({ kind }) => kind === "nearby")?.tours.length ?? 0;

  function locate() {
    if (isLocatingRef.current) return;
    isLocatingRef.current = true;
    setView((view) => ({ ...view, status: "locating" }));

    const settle = (answer: Partial<View>) => {
      isLocatingRef.current = false;
      setView((view) => ({ ...view, ...answer }));
    };
    readPosition(
      (found) => settle({ status: "located", position: found, mapPlace: null }),
      (error) => settle({ status: error }),
    );
  }

  return (
    <>
      <div className="flex flex-col gap-3">
        <p role="status" className="text-lg">
          {locationNotice(status, nearbyCount)}
        </p>
        {/* Always the same button and never disabled, so it keeps the focus. */}
        <Button variant="secondary" onClick={status === "located" ? () => setView(BY_CITY) : locate}>
          {status === "located" ? "Ver por ciudad" : "Ver los que tengo cerca"}
        </Button>
      </div>

      {groups.map(({ kind, title, tours: grouped }, i) => (
        <section key={title} aria-labelledby={`grupo-${i + 1}`} className="flex flex-col gap-3">
          <h2 id={`grupo-${i + 1}`} className="text-2xl font-bold">
            {title}
          </h2>
          <ol start={grouped[0].number} className="flex flex-col gap-3">
            {grouped.map((tour) => (
              <TourCard
                key={tour.slug}
                tour={tour}
                isFeatured={tour.number === 1}
                showsPlace={kind !== "city"}
              />
            ))}
          </ol>
        </section>
      ))}

      <StartsMap
        tours={groups.flatMap((group) => group.tours)}
        chosenPlace={mapPlace}
        onChoose={(place) => setView((view) => ({ ...view, mapPlace: place }))}
      />
    </>
  );
}
