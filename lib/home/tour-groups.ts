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

export interface TourGroup<T> {
  /** City and country, which tell apart two cities with the same name. */
  place: string;
  title: string;
  tours: T[];
}

/** Besides these two, the place of a city. */
export const ALL = "all";
export const NEARBY = "nearby";

export const isNearby = (distance: number) => distance <= NEARBY_KM * 1000;

const placeName = ({ city, country }: PlacedTour) => `${city}, ${country}`;

/** In the order in which each city appears. */
function groupByPlace<T extends PlacedTour>(
  tours: readonly T[],
  titleOf: (tour: T) => string,
): TourGroup<T>[] {
  const groups = new Map<string, TourGroup<T>>();
  for (const tour of tours) {
    const place = placeName(tour);
    const group = groups.get(place);
    if (group) group.tours.push(tour);
    else groups.set(place, { place, title: titleOf(tour), tours: [tour] });
  }
  return [...groups.values()];
}

/** First the city with more tours, and then in alphabetical order. */
const groupByCity = <T extends PlacedTour>(tours: readonly T[]) =>
  groupByPlace(tours, placeName).sort(
    (a, b) => b.tours.length - a.tours.length || a.place.localeCompare(b.place, "es"),
  );

/** Only the ones nearby, from the closest. */
export function groupNearby<T extends PlacedTour>(
  tours: readonly T[],
  position: LatLng,
): TourGroup<T>[] {
  const nearby = tours
    .map((tour) => ({
      tour,
      distance: tour.start === null ? Infinity : distanceM(position, tour.start),
    }))
    .filter(({ distance }) => isNearby(distance))
    .sort((a, b) => a.distance - b.distance)
    .map(({ tour }) => tour);
  return groupByPlace(nearby, ({ city }) => `Cerca tuyo, en ${city}`);
}

/** The list is never empty: without a position, or with none nearby, it has all the tours. */
export function shownGroups<T extends PlacedTour>(
  tours: readonly T[],
  filter: string,
  position: LatLng | null,
): TourGroup<T>[] {
  const cities = groupByCity(tours);
  if (filter === ALL) return cities;
  if (filter !== NEARBY) return cities.filter(({ place }) => place === filter);
  const nearby = position === null ? [] : groupNearby(tours, position);
  return nearby.length > 0 ? nearby : cities;
}

export interface CityFilter {
  place: string;
  label: string;
}

/** With a single city there is nothing to choose. */
export function cityFilters(tours: readonly PlacedTour[]): CityFilter[] {
  const cities = groupByCity(tours).map(({ place, tours: [{ city }] }) => ({ place, city }));
  if (cities.length < 2) return [];
  return cities.map(({ place, city }) => {
    const isRepeated = cities.some((other) => other.city === city && other.place !== place);
    return { place, label: isRepeated ? place : city };
  });
}
