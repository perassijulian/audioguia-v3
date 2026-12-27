import { distanceM } from "../geo/distance";
import type { LatLng } from "../geo/distance";

export const NEARBY_KM = 150;

/** What it takes to place a tour in the home page. */
export interface PlacedTour {
  city: string;
  country: string;
  /** Its first point. A draft can have none. */
  start: LatLng | null;
}

interface Group<T> {
  kind: "city" | "nearby" | "explore";
  title: string;
  tours: T[];
}

export type TourGroup<T> = Group<T & { number: number }>;

export const placeName = ({ city, country }: Pick<PlacedTour, "city" | "country">) =>
  `${city}, ${country}`;

export const isNearby = (distance: number) => distance <= NEARBY_KM * 1000;

/** First the city with more tours, and then in alphabetical order. */
function groupByCity<T extends PlacedTour>(tours: readonly T[]): Group<T>[] {
  const groups = new Map<string, Group<T>>();
  for (const tour of tours) {
    const title = placeName(tour);
    const group = groups.get(title);
    if (group) group.tours.push(tour);
    else groups.set(title, { kind: "city", title, tours: [tour] });
  }
  return [...groups.values()].sort(
    (a, b) => b.tours.length - a.tours.length || a.title.localeCompare(b.title, "es"),
  );
}

function groupByDistance<T extends PlacedTour>(tours: readonly T[], position: LatLng): Group<T>[] {
  const measured = tours.map((tour) => ({
    tour,
    distance: tour.start === null ? Infinity : distanceM(position, tour.start),
  }));
  const nearby = measured
    .filter(({ distance }) => isNearby(distance))
    .sort((a, b) => a.distance - b.distance);
  const others = measured.filter(({ distance }) => !isNearby(distance));

  const groups: Group<T>[] = [
    { kind: "nearby", title: "Cerca tuyo", tours: nearby.map(({ tour }) => tour) },
    { kind: "explore", title: "Explorar", tours: others.map(({ tour }) => tour) },
  ];
  return groups.filter((group) => group.tours.length > 0);
}

/** Without a position, by city. The numbers go on from one group to the next, for the map. */
export function groupTours<T extends PlacedTour>(
  tours: readonly T[],
  position: LatLng | null,
): TourGroup<T>[] {
  const cities = groupByCity(tours);
  const groups =
    position === null
      ? cities
      : groupByDistance(cities.flatMap((city) => city.tours), position);

  let number = 0;
  return groups.map((group) => ({
    ...group,
    tours: group.tours.map((tour) => ({ ...tour, number: ++number })),
  }));
}
