import { describe, expect, it } from "vitest";
import { MAX_ACCURACY_M } from "../tour-engine";
import type { PositionFix } from "../tour-engine";
import { accuracyNotice, geoNotice } from "./geo-notice";

const fixWith = (accuracyM: number): PositionFix => ({
  lat: -54.8075,
  lng: -68.304,
  accuracyM,
  timestampMs: 0,
});

describe("geoNotice", () => {
  it("says it is looking for the position before the first reading", () => {
    expect(geoNotice(null, null)).toContain("Buscando tu ubicación");
  });

  it("goes away with the first reading", () => {
    expect(geoNotice(null, fixWith(5))).toBeNull();
  });

  it.each([
    ["denied", "permiso"],
    ["unavailable", "No pudimos usar tu ubicación"],
    ["unsupported", "No pudimos usar tu ubicación"],
    ["timeout", "Buscando señal de GPS"],
  ] as const)("%s offers the manual mode, even with an old reading", (error, reason) => {
    for (const lastFix of [null, fixWith(5)]) {
      const notice = geoNotice(error, lastFix);
      expect(notice).toContain(reason);
      expect(notice).toContain("a mano");
      expect(notice, "the compact panel does not name the list").toContain(
        "deslizá el panel hacia arriba para ver la lista",
      );
    }
  });
});

describe("accuracyNotice", () => {
  it("shows only for readings the engine ignores", () => {
    expect(accuracyNotice(null)).toBeNull();
    expect(accuracyNotice(fixWith(MAX_ACCURACY_M))).toBeNull();
    expect(accuracyNotice(fixWith(MAX_ACCURACY_M + 1))).toContain("a mano");
  });
});
