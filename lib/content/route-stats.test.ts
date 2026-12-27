import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadTour } from "./load";
import { tourDurationS, WALKING_SPEED_KMH, walkDistanceM } from "./route-stats";

const uno = { lat: -54.8075, lng: -68.304 };
const dos = { lat: -54.8075, lng: -68.306 };
const tres = { lat: -54.8065, lng: -68.306 };

const route = {
  points: [uno, dos],
  walkways: [],
  legs: [{ distanceM: 350, path: [] }],
};

const audioOf = (durationS: number) => ({
  file: "audio/x/01-uno.00000000.mp3",
  hash: "00000000",
  fileHash: "00000000",
  durationS,
  voice: "v",
  model: "m",
  settings: {},
});

describe("walkDistanceM", () => {
  it.each([[[]], [[uno]]])("is 0 without legs", (points) => {
    expect(walkDistanceM({ points, walkways: [], route: null })).toBe(0);
  });

  it("adds up the legs in order", () => {
    const distance = walkDistanceM({ points: [uno, dos, tres], walkways: [], route: null });
    expect(distance).toBeGreaterThan(236);
    expect(distance).toBeLessThan(242);
  });

  it("depends on the order of the points", () => {
    expect(walkDistanceM({ points: [uno, tres, dos], walkways: [], route: null })).toBeGreaterThan(
      walkDistanceM({ points: [uno, dos, tres], walkways: [], route: null }),
    );
  });

  it("adds up the legs of the walking route", () => {
    expect(walkDistanceM({ points: [uno, dos], walkways: [], route })).toBe(350);
  });

  it("goes back to the straight line when the route is stale", () => {
    const points = [dos, uno];
    expect(walkDistanceM({ points, walkways: [], route })).toBe(walkDistanceM({ points, walkways: [], route: null }));
  });
});

describe("tourDurationS", () => {
  it("is the audio alone when there is nothing to walk", () => {
    expect(tourDurationS({ points: [], walkways: [], route: null, audio: { a: audioOf(20), b: audioOf(12.5) } })).toBe(32.5);
  });

  it("adds the walk at a constant pace", () => {
    const points = [uno, dos];
    const walkS = tourDurationS({ points, walkways: [], route: null, audio: {} });
    expect(walkS).toBeCloseTo((walkDistanceM({ points, walkways: [], route: null }) / 1000 / WALKING_SPEED_KMH) * 3600);
    expect(walkS).toBeGreaterThan(100);
    expect(walkS).toBeLessThan(105);
    expect(tourDurationS({ points, walkways: [], route: null, audio: { a: audioOf(60) } })).toBeCloseTo(walkS + 60);
  });

  it("walks the saved route", () => {
    const walkS = tourDurationS({ points: [uno, dos], walkways: [], route, audio: {} });
    expect(walkS).toBeCloseTo((0.35 / WALKING_SPEED_KMH) * 3600);
  });

  it("measures the test tour from its files", async () => {
    const { tour } = await loadTour("dev-test", path.resolve("content/tours"));
    expect(tour).not.toBeNull();
    const walkS = tourDurationS({ ...tour!, audio: {} });
    expect(tourDurationS(tour!)).toBeCloseTo(walkS + 60);
  });
});
