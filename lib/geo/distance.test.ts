import { describe, expect, it } from "vitest";
import { distanceM } from "./distance";

describe("distanceM", () => {
  it("is 0 for the same point", () => {
    expect(distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8075, lng: -68.304 })).toBe(0);
  });

  it("measures 0.002 degrees of longitude in Ushuaia as about 128 m", () => {
    const d = distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8075, lng: -68.306 });
    expect(d).toBeGreaterThan(126);
    expect(d).toBeLessThan(130);
  });

  it("measures 0.001 degrees of latitude as about 111 m", () => {
    const d = distanceM({ lat: -54.8075, lng: -68.304 }, { lat: -54.8065, lng: -68.304 });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112.5);
  });
});
