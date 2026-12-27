import { describe, expect, it } from "vitest";
import { distanceM } from "../geo/distance";
import type { LatLng } from "../geo/distance";
import { groupTours, isNearby } from "./tour-groups";

const USHUAIA = { lat: -54.8075, lng: -68.304 };
const PUERTO_NATALES = { lat: -51.7295, lng: -72.506 };
const GILI = { lat: -8.35, lng: 116.04 };

const METERS_PER_DEGREE_NORTH = distanceM({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
const northOf = ({ lat, lng }: LatLng, meters: number) => ({
  lat: lat + meters / METERS_PER_DEGREE_NORTH,
  lng,
});

const tour = (slug: string, start: LatLng | null, city: string, country: string) => ({
  slug,
  start,
  city,
  country,
});
const barcos = tour("barcos", northOf(USHUAIA, 2000), "Ushuaia", "Argentina");
const presidio = tour("presidio", northOf(USHUAIA, 500), "Ushuaia", "Argentina");
const costanera = tour("costanera", PUERTO_NATALES, "Puerto Natales", "Chile");
const isla = tour("isla", GILI, "Gili Trawangan", "Indonesia");
const tours = [barcos, isla, costanera, presidio];

const summary = (placed: typeof tours, position: LatLng | null) =>
  groupTours(placed, position).map(({ kind, title, tours: grouped }) => ({
    kind,
    title,
    tours: grouped.map(({ number, slug }) => `${number} ${slug}`),
  }));

describe("groupTours", () => {
  it("without a position, groups all the tours by city, from the one with more tours", () => {
    expect(summary(tours, null)).toEqual([
      { kind: "city", title: "Ushuaia, Argentina", tours: ["1 barcos", "2 presidio"] },
      { kind: "city", title: "Gili Trawangan, Indonesia", tours: ["3 isla"] },
      { kind: "city", title: "Puerto Natales, Chile", tours: ["4 costanera"] },
    ]);
  });

  it("does not mix two cities with the same name", () => {
    const [chile, spain] = ["Chile", "España"].map((country) =>
      tour(country, null, "Santiago", country),
    );
    expect(groupTours([spain, chile], null).map(({ title }) => title)).toEqual([
      "Santiago, Chile",
      "Santiago, España",
    ]);
  });

  it("with a position, puts first the ones nearby, from the closest", () => {
    expect(summary(tours, USHUAIA)).toEqual([
      { kind: "nearby", title: "Cerca tuyo", tours: ["1 presidio", "2 barcos"] },
      { kind: "explore", title: "Explorar", tours: ["3 isla", "4 costanera"] },
    ]);
  });

  it("with none nearby, all are to explore, in the order of the cities", () => {
    expect(summary(tours, { lat: 40.4, lng: -3.7 })).toEqual([
      { kind: "explore", title: "Explorar", tours: ["1 barcos", "2 presidio", "3 isla", "4 costanera"] },
    ]);
  });

  it("with all nearby, there is nothing to explore", () => {
    expect(summary([barcos], USHUAIA)).toEqual([
      { kind: "nearby", title: "Cerca tuyo", tours: ["1 barcos"] },
    ]);
  });

  it("the limit is 150 km, included", () => {
    expect(isNearby(150_000)).toBe(true);
    expect(isNearby(150_000.001)).toBe(false);

    const kindAt = (meters: number) => groupTours([barcos], northOf(barcos.start!, meters))[0].kind;
    expect(kindAt(149_999)).toBe("nearby");
    expect(kindAt(150_001)).toBe("explore");
  });

  it("a tour without points is never nearby", () => {
    expect(summary([tour("vacio", null, "Ushuaia", "Argentina")], USHUAIA)).toEqual([
      { kind: "explore", title: "Explorar", tours: ["1 vacio"] },
    ]);
  });

  it.each([[null], [USHUAIA]])("without tours there are no groups, with position %j", (position) => {
    expect(groupTours([], position)).toEqual([]);
  });
});
