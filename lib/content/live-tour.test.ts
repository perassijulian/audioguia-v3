import { describe, expect, it } from "vitest";
import { NO_APPROVALS } from "./approvals";
import { EMPTY_CLAIMS } from "./claims";
import { liveTourVersion, toLiveTourData } from "./live-tour";
import type { Tour } from "./schema";

const point = (id: string, lat: number) => ({
  id,
  title: `Punto ${id}`,
  summary: "Resumen",
  lat,
  lng: -68.3,
  radiusM: 35,
  script: "Guion",
});

const tour: Tour = {
  slug: "centro",
  status: "draft",
  title: "Centro",
  description: "Descripción",
  city: "Ushuaia",
  country: "Argentina",
  language: "es",
  points: [point("01-uno", -54.8), point("02-dos", -54.81)],
  audio: {
    "01-uno": {
      file: "audio/centro/01-uno.aaaaaaaa.mp3",
      hash: "a".repeat(64),
      fileHash: "b".repeat(64),
      durationS: 1,
      voice: "v",
      model: "m",
      settings: {},
    },
  },
  claims: EMPTY_CLAIMS,
  approvals: NO_APPROVALS,
  walkways: [],
  route: null,
  mapImage: null,
};

const route: Tour["route"] = {
  points: tour.points.map(({ lat, lng }) => ({ lat, lng })),
  walkways: [],
  legs: [
    {
      distanceM: 1500,
      path: [
        [-54.8, -68.301],
        [-54.81, -68.301],
      ],
    },
  ],
};

const versionOf = (changed: Partial<Tour>, debug = false) =>
  liveTourVersion(toLiveTourData({ ...tour, ...changed }, debug));
const withFirstPoint = (changed: Partial<Tour["points"][number]>) => ({
  points: [{ ...tour.points[0], ...changed }, tour.points[1]],
});

describe("toLiveTourData", () => {
  it("carries the walking path, which has to be drawn without connection", () => {
    expect(toLiveTourData({ ...tour, route }, false).path).toEqual([
      [
        [-54.8, -68.3],
        [-54.8, -68.301],
        [-54.81, -68.301],
        [-54.81, -68.3],
      ],
    ]);
  });
});

describe("the length of each audio", () => {
  it("goes with its point, and is null without audio", () => {
    const { points } = toLiveTourData(tour, false);
    expect(points.map(({ durationS }) => durationS)).toEqual([1, null]);
  });
});

describe("liveTourVersion", () => {
  it("is the same for the same data", () => {
    expect(versionOf({})).toMatch(/^[0-9a-f]{16}$/);
    expect(versionOf({})).toBe(versionOf({}));
  });

  it.each<{ name: string; changed: Partial<Tour> }>([
    { name: "the title", changed: { title: "Otro" } },
    { name: "a coordinate", changed: withFirstPoint({ lat: -54.8001 }) },
    { name: "a radius", changed: withFirstPoint({ radiusM: 40 }) },
    { name: "the title of a point", changed: withFirstPoint({ title: "Otro" }) },
    { name: "the order", changed: { points: [...tour.points].reverse() } },
    { name: "the walking route", changed: { route } },
    { name: "an audio", changed: { audio: {} } },
  ])("changes with $name", ({ changed }) => {
    expect(versionOf(changed)).not.toBe(versionOf({}));
  });

  it("does not change with what the live page does not use", () => {
    expect(versionOf(withFirstPoint({ script: "Otro guion" }))).toBe(versionOf({}));
  });
});
