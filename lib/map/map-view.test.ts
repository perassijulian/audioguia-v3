import { describe, expect, it } from "vitest";
import { fitPadding, holdAfterMove, pointPadding } from "./map-view";

describe("holdAfterMove", () => {
  it("the map stays with the person while they are in its center, like after a zoom", () => {
    expect(holdAfterMove("person", 0)).toBe("person");
    // A reading of the GPS can arrive in the middle of an animation.
    expect(holdAfterMove("person", 6)).toBe("person");
  });

  it("moved away from the person, it stays where it was left", () => {
    expect(holdAfterMove("person", 40)).toBe("hand");
  });

  it("being near the person does not make it follow them", () => {
    expect(holdAfterMove("hand", 0)).toBe("hand");
    expect(holdAfterMove("tour", 0)).toBe("tour");
  });
});

describe("fitPadding", () => {
  it("leaves the covered part and an edge", () => {
    expect(fitPadding(80, 700)).toEqual([40, 120]);
  });

  it("on a low screen it leaves height to see the points", () => {
    expect(fitPadding(300, 700)).toEqual([40, 290]);
    expect(fitPadding(300, 100)).toEqual([40, 0]);
  });
});

describe("pointPadding", () => {
  // The highlighted marker, with its ring.
  const MARKER_RADIUS_PX = 27;

  it("leaves the buttons of the map aside", () => {
    expect(pointPadding({ coveredPx: 418, sidePx: 48, mapHeightPx: 1028 })).toEqual([88, 458]);
  });

  it.each([
    ["390 x 664", 664, 418],
    ["375 x 553", 553, 348],
    ["667 x 375", 375, 264],
  ])("at %s, the whole marker is between the header and the open panel", (_, screenPx, bottomPx) => {
    const mapHeightPx = screenPx + bottomPx - 54;
    const [, paddingPx] = pointPadding({ coveredPx: bottomPx, sidePx: 0, mapHeightPx });
    expect(paddingPx - MARKER_RADIUS_PX).toBeGreaterThanOrEqual(bottomPx);
    expect(paddingPx).toBeLessThanOrEqual(mapHeightPx / 2);
  });
});
