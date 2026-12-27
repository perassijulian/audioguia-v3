import { describe, expect, it } from "vitest";
import { fitPadding, holdAfterMove, pointPadding } from "./map-view";

describe("holdAfterMove", () => {
  it("only a pinch takes the map from the tour", () => {
    expect(holdAfterMove("tour", "pinch", 0)).toBe("hand");
    expect(holdAfterMove("tour", "zoom", 300)).toBe("tour");
    // The popup of a marker, or its focus with the tabulator.
    expect(holdAfterMove("tour", "other", 300)).toBe("tour");
  });

  it("following the person, the buttons of the zoom go on, wherever it left them", () => {
    // A tap in the middle of the pan of a reading stops it half way.
    expect(holdAfterMove("person", "zoom", 73)).toBe("person");
  });

  it("following the person, a pinch goes on only if they are still in the center", () => {
    expect(holdAfterMove("person", "pinch", 6)).toBe("person");
    expect(holdAfterMove("person", "pinch", 40)).toBe("hand");
  });

  it("does not say that it follows the person when a popup moved it away, nor that it was by hand", () => {
    expect(holdAfterMove("person", "other", 6)).toBe("person");
    expect(holdAfterMove("person", "other", 40)).toBe("tour");
  });

  it("without a position, only a pinch says something", () => {
    expect(holdAfterMove("person", "other", null)).toBe("person");
    expect(holdAfterMove("person", "zoom", null)).toBe("person");
    expect(holdAfterMove("person", "pinch", null)).toBe("hand");
  });

  it.each(["pinch", "zoom", "other"] as const)("left by hand, it stays there after: %s", (cause) => {
    expect(holdAfterMove("hand", cause, 0)).toBe("hand");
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
