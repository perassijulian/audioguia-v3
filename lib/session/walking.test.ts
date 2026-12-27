import { describe, expect, it } from "vitest";
import { createEngine, MAX_ACCURACY_M, step } from "../tour-engine";
import type { EngineEvent, EnginePoint, PositionFix } from "../tour-engine";
import { distanceText, playsOnArrival, stepText, usablePosition } from "./walking";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
const METERS_PER_DEGREE = 111_195;

const fixAt = (metersAway: number, accuracyM = 5): PositionFix => ({
  lat: A.lat + metersAway / METERS_PER_DEGREE,
  lng: A.lng,
  accuracyM,
  timestampMs: 0,
});

describe("usablePosition", () => {
  it("is the last reading", () => {
    expect(usablePosition(null, fixAt(100))).toEqual(fixAt(100));
  });

  it("there is none before the first reading", () => {
    expect(usablePosition(null, null)).toBeNull();
  });

  it.each(["denied", "unavailable", "timeout", "unsupported"] as const)(
    "an old reading does not count after %s",
    (error) => {
      expect(usablePosition(error, fixAt(100))).toBeNull();
    },
  );

  it("a reading made of NaN is not a position", () => {
    expect(usablePosition(null, { ...fixAt(0), lat: NaN })).toBeNull();
    expect(usablePosition(null, { ...fixAt(0), accuracyM: NaN })).toBeNull();
  });
});

describe("distanceText", () => {
  it.each([
    [3, "Menos de 10 m"],
    [123, "120 m"],
    [1234, "1,2 km"],
  ])("%s meters away", (meters, text) => {
    expect(distanceText(fixAt(meters), A)).toBe(text);
  });

  it("says it is approximate only with an accuracy the engine ignores", () => {
    expect(distanceText(fixAt(120, MAX_ACCURACY_M), A)).toBe("120 m");
    expect(distanceText(fixAt(120, MAX_ACCURACY_M + 1), A)).toBe("120 m aprox.");
  });
});

describe("playsOnArrival", () => {
  const after = (...events: EngineEvent[]) =>
    events.reduce((state, event) => step(state, event).state, createEngine([A]));

  it("while the position can start it", () => {
    expect(playsOnArrival(after(), "a", fixAt(100))).toBe(true);
    expect(playsOnArrival(after(), "a", null)).toBe(false);
    expect(playsOnArrival(after(), "a", fixAt(100, MAX_ACCURACY_M + 1))).toBe(false);
  });

  it("not with the tour paused", () => {
    expect(playsOnArrival(after({ type: "user-pause" }), "a", fixAt(100))).toBe(false);
  });

  it("not a point that already had its turn and failed", () => {
    const failed = after(
      { type: "user-play", pointId: "a" },
      { type: "audio-failed", pointId: "a" },
    );
    expect(playsOnArrival(failed, "a", fixAt(100))).toBe(false);
  });
});

describe("stepText", () => {
  it("places the point in the tour, and ends in the last one", () => {
    expect(stepText(["a", "b", "c"], "b")).toBe("2 de 3");
    expect(stepText(["a", "b", "c"], null)).toBe("3 de 3");
  });
});
