import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadTour } from "./load";
import { routeDistanceM, tourDurationS, WALKING_SPEED_KMH } from "./route-stats";

const uno = { lat: -54.8075, lng: -68.304 };
const dos = { lat: -54.8075, lng: -68.306 };
const tres = { lat: -54.8065, lng: -68.306 };

const audioOf = (durationS: number) => ({
  file: "audio/x/01-uno.00000000.mp3",
  hash: "00000000",
  fileHash: "00000000",
  durationS,
  voice: "v",
  model: "m",
  settings: {},
});

describe("routeDistanceM", () => {
  it.each([[[]], [[uno]]])("is 0 without legs", (points) => {
    expect(routeDistanceM(points)).toBe(0);
  });

  it("adds up the legs in order", () => {
    const distance = routeDistanceM([uno, dos, tres]);
    expect(distance).toBeGreaterThan(236);
    expect(distance).toBeLessThan(242);
  });

  it("depends on the order of the points", () => {
    expect(routeDistanceM([uno, tres, dos])).toBeGreaterThan(routeDistanceM([uno, dos, tres]));
  });
});

describe("tourDurationS", () => {
  it("is the audio alone when there is nothing to walk", () => {
    expect(tourDurationS({ points: [], audio: { a: audioOf(20), b: audioOf(12.5) } })).toBe(32.5);
  });

  it("adds the walk at a constant pace", () => {
    const points = [uno, dos];
    const walkS = tourDurationS({ points, audio: {} });
    expect(walkS).toBeCloseTo((routeDistanceM(points) / 1000 / WALKING_SPEED_KMH) * 3600);
    expect(walkS).toBeGreaterThan(100);
    expect(walkS).toBeLessThan(105);
    expect(tourDurationS({ points, audio: { a: audioOf(60) } })).toBeCloseTo(walkS + 60);
  });

  it("measures the test tour from its files", async () => {
    const { tour } = await loadTour("dev-test", path.resolve("content/tours"));
    expect(tour).not.toBeNull();
    const walkS = tourDurationS({ points: tour!.points, audio: {} });
    expect(tourDurationS(tour!)).toBeCloseTo(walkS + 60);
  });
});
