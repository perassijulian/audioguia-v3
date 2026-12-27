import { describe, expect, it } from "vitest";
import { liveLayout } from "./live-layout";

describe("liveLayout", () => {
  it("the notices go over the map when there is room", () => {
    expect(
      liveLayout({ screenPx: 667, headerPx: 68, closedPx: 268, noticesPx: 90, panelPx: 268 }),
    ).toEqual({ topPx: 68, bottomPx: 268, noticesRoomPx: 211 });
  });

  it.each([
    ["on its side", { screenPx: 375, headerPx: 68, closedPx: 266, noticesPx: 90, panelPx: 303 }],
    ["with a large text", { screenPx: 667, headerPx: 90, closedPx: 400, noticesPx: 200, panelPx: 580 }],
  ])("they go inside the panel, which covers more, %s", (_, sizes) => {
    expect(liveLayout(sizes)).toEqual({
      topPx: sizes.headerPx,
      bottomPx: sizes.panelPx,
      noticesRoomPx: null,
    });
  });

  it("the open list does not count", () => {
    const sizes = { screenPx: 667, headerPx: 68, closedPx: 268, noticesPx: 0, panelPx: 595 };
    expect(liveLayout(sizes).bottomPx).toBe(268);
  });

  it("where the notices are does not change where they go", () => {
    const sizes = { screenPx: 500, headerPx: 68, closedPx: 268, panelPx: 420 };
    expect(liveLayout({ ...sizes, noticesPx: 0 }).noticesRoomPx).toBeNull();
    expect(liveLayout({ ...sizes, noticesPx: 152 }).noticesRoomPx).toBeNull();
  });
});
