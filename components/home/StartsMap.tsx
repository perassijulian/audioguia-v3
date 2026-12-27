import { TourMap } from "@/components/map/TourMap";
import { Button } from "@/components/ui/Button";
import { placeName } from "@/lib/home/tour-groups";
import type { HomeTour } from "./HomeTours";

interface StartsMapProps {
  /** In the order of the list. */
  tours: (HomeTour & { number: number })[];
  /** Without one, the city of the first tour. */
  chosenPlace: string | null;
  onChoose: (place: string) => void;
}

// One city at a time: with two continents in the same map, the starts of a city fall on each other.
export function StartsMap({ tours, chosenPlace, onChoose }: StartsMapProps) {
  const starts = tours.flatMap((tour) => {
    const { slug, number, title, start } = tour;
    if (start === null) return [];
    const marker = { id: slug, number, title, ...start, href: `/recorridos/${slug}` };
    return [{ place: placeName(tour), marker }];
  });
  if (starts.length === 0) return null;

  const places = [...new Set(starts.map(({ place }) => place))];
  const shownPlace = chosenPlace ?? places[0];

  return (
    <section aria-labelledby="mapa" className="flex flex-col gap-3">
      <h2 id="mapa" className="text-2xl font-bold">
        En el mapa
      </h2>
      {places.length > 1 && (
        <div role="group" aria-label="Ciudad del mapa" className="flex flex-wrap gap-2">
          {places.map((place) => (
            <Button
              key={place}
              variant="secondary"
              aria-pressed={place === shownPlace}
              onClick={() => onChoose(place)}
            >
              {place}
            </Button>
          ))}
        </div>
      )}
      {/* The map only frames its markers when it is created. */}
      <TourMap
        key={shownPlace}
        label={`Mapa con el inicio de los recorridos en ${shownPlace}`}
        markers={starts.filter(({ place }) => place === shownPlace).map(({ marker }) => marker)}
        path={[]}
      />
    </section>
  );
}
