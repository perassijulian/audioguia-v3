import { describe, expect, it } from "vitest";
import { distanceM } from "../geo/distance";
import type { LatLng } from "../geo/distance";
import { ALL, cityFilters, isNearby, NEARBY, shownGroups } from "./tour-groups";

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

const summary = (placed: typeof tours, filter: string, position: LatLng | null = null) =>
  shownGroups(placed, filter, position).map(({ title, tours: grouped }) => ({
    title,
    tours: grouped.map(({ slug }) => slug),
  }));

const BY_CITY = [
  { title: "Ushuaia, Argentina", tours: ["barcos", "presidio"] },
  { title: "Gili Trawangan, Indonesia", tours: ["isla"] },
  { title: "Puerto Natales, Chile", tours: ["costanera"] },
];

describe("shownGroups", () => {
  it("with all, groups the tours by city, from the one with more tours", () => {
    expect(summary(tours, ALL)).toEqual(BY_CITY);
  });

  it("does not mix two cities with the same name", () => {
    const [chile, spain] = ["Chile", "España"].map((country) =>
      tour(country, null, "Santiago", country),
    );
    expect(summary([spain, chile], ALL).map(({ title }) => title)).toEqual([
      "Santiago, Chile",
      "Santiago, España",
    ]);
  });

  it("with a city, shows only that one", () => {
    expect(summary(tours, "Puerto Natales, Chile")).toEqual([BY_CITY[2]]);
  });

  it("a position changes nothing if the nearby ones are not the chosen ones", () => {
    expect(summary(tours, ALL, USHUAIA)).toEqual(BY_CITY);
    expect(summary(tours, "Puerto Natales, Chile", USHUAIA)).toEqual([BY_CITY[2]]);
  });

  it("shows only the nearby ones, from the closest", () => {
    expect(summary(tours, NEARBY, USHUAIA)).toEqual([
      { title: "Cerca tuyo, en Ushuaia", tours: ["presidio", "barcos"] },
    ]);
  });

  it("with two cities nearby, the closest goes first", () => {
    const tolhuin = tour("lago", northOf(USHUAIA, 60_000), "Tolhuin", "Argentina");
    const far = tour("lejos", northOf(USHUAIA, 90_000), "Ushuaia", "Argentina");
    const near = northOf(USHUAIA, 65_000);
    expect(summary([barcos, far, tolhuin, isla], NEARBY, near)).toEqual([
      { title: "Cerca tuyo, en Tolhuin", tours: ["lago"] },
      { title: "Cerca tuyo, en Ushuaia", tours: ["lejos", "barcos"] },
    ]);
  });

  it.each([
    { name: "while there is no position", position: null },
    { name: "with none nearby", position: { lat: 40.4, lng: -3.7 } },
  ])("shows all of them $name", ({ position }) => {
    expect(summary(tours, NEARBY, position)).toEqual(BY_CITY);
  });

  it("the limit is 150 km, included", () => {
    expect(isNearby(150_000)).toBe(true);
    expect(isNearby(150_000.001)).toBe(false);

    const titleAt = (meters: number) =>
      summary([barcos], NEARBY, northOf(barcos.start!, meters))[0].title;
    expect(titleAt(149_999)).toBe("Cerca tuyo, en Ushuaia");
    expect(titleAt(150_001)).toBe("Ushuaia, Argentina");
  });

  it("a tour without points is never nearby", () => {
    const empty = tour("vacio", null, "Ushuaia", "Argentina");
    expect(summary([empty, barcos], NEARBY, USHUAIA)).toEqual([
      { title: "Cerca tuyo, en Ushuaia", tours: ["barcos"] },
    ]);
  });

  it.each([ALL, NEARBY])("without tours there are no groups, with %s", (filter) => {
    expect(shownGroups([], filter, USHUAIA)).toEqual([]);
  });
});

describe("cityFilters", () => {
  it("has the cities in the order of the list", () => {
    expect(cityFilters(tours)).toEqual([
      { place: "Ushuaia, Argentina", label: "Ushuaia" },
      { place: "Gili Trawangan, Indonesia", label: "Gili Trawangan" },
      { place: "Puerto Natales, Chile", label: "Puerto Natales" },
    ]);
  });

  it("is empty with a single city", () => {
    expect(cityFilters([barcos, presidio])).toEqual([]);
  });

  it("adds the country to tell apart two cities with the same name", () => {
    const santiagos = ["Chile", "España"].map((country) => tour(country, null, "Santiago", country));
    expect(cityFilters([...santiagos, barcos]).map(({ label }) => label)).toEqual([
      "Santiago, Chile",
      "Santiago, España",
      "Ushuaia",
    ]);
  });
});
