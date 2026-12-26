import { describe, expect, it } from "vitest";
import { confirmedInside, createGeofence, updateGeofence } from "./geofence";
import type { EnginePoint, PositionFix } from "./types";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
const B: EnginePoint = { id: "b", lat: -54.8075, lng: -68.306, radiusM: 35 };
const FAR = { lat: -54.8, lng: -68.3 };
const NORTH_34_M = { lat: A.lat + 0.000306, lng: A.lng };
const NORTH_37_M = { lat: A.lat + 0.000333, lng: A.lng };

const fix = (p: { lat: number; lng: number }, accuracyM = 10): PositionFix => ({
  lat: p.lat,
  lng: p.lng,
  accuracyM,
  timestampMs: 0,
});

const feed = (fixes: PositionFix[]) =>
  fixes.reduce((state, f) => updateGeofence(state, [A, B], f), createGeofence());

describe("confirmedInside", () => {
  it.each<{ name: string; fixes: PositionFix[]; expected: string[] }>([
    { name: "one fix is not enough", fixes: [fix(A)], expected: [] },
    { name: "two consecutive fixes confirm", fixes: [fix(A), fix(A)], expected: ["a"] },
    { name: "a jump away resets the streak", fixes: [fix(A), fix(FAR), fix(A)], expected: [] },
    { name: "leaving unconfirms", fixes: [fix(A), fix(A), fix(FAR)], expected: [] },
    { name: "accuracy of exactly 50 is accepted", fixes: [fix(A, 50), fix(A, 50)], expected: ["a"] },
    { name: "accuracy of 50.01 is ignored", fixes: [fix(A, 50.01), fix(A, 50.01)], expected: [] },
    {
      name: "an ignored fix does not break the streak",
      fixes: [fix(A, 10), fix(A, 80), fix(A, 10)],
      expected: ["a"],
    },
    { name: "an ignored fix does not count", fixes: [fix(A, 10), fix(A, 80)], expected: [] },
    {
      name: "NaN coordinates are ignored",
      fixes: [fix(A), fix({ lat: NaN, lng: A.lng }), fix(A)],
      expected: ["a"],
    },
    {
      name: "a fix on the edge is inside",
      fixes: [fix(NORTH_34_M), fix(NORTH_34_M)],
      expected: ["a"],
    },
    {
      name: "a fix just outside is outside",
      fixes: [fix(NORTH_37_M), fix(NORTH_37_M)],
      expected: [],
    },
    { name: "moving from A to B", fixes: [fix(A), fix(A), fix(B), fix(B)], expected: ["b"] },
  ])("$name", ({ fixes, expected }) => {
    expect(confirmedInside(feed(fixes))).toEqual(expected);
  });
});

describe("updateGeofence immutability", () => {
  it("returns the same state for an ignored fix", () => {
    const state = feed([fix(A)]);
    expect(updateGeofence(state, [A, B], fix(A, 80))).toBe(state);
  });

  it("does not mutate a frozen state", () => {
    const state = feed([fix(A)]);
    Object.freeze(state);
    Object.freeze(state.counts);

    for (const f of [fix(A), fix(FAR), fix(A, 80), fix({ lat: NaN, lng: NaN })]) {
      expect(() => updateGeofence(state, [A, B], f)).not.toThrow();
    }
    expect(state).toEqual({ counts: { a: 1, b: 0 }, lastFix: fix(A) });
  });
});
