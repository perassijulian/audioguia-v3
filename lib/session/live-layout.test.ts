import { describe, expect, it } from "vitest";
import { liveLayout } from "./live-layout";

const COMPACT = { screenPx: 664, headerPx: 54, closedPx: 80, remPx: 16, isOpen: false };
const OPEN = { ...COMPACT, isOpen: true };
const ROW_PX = 60;
const SEEK_ROW_PX = 52;

describe("liveLayout", () => {
  it("compact, the panel covers what is always in sight of it", () => {
    expect(liveLayout(COMPACT)).toEqual({
      topPx: 54,
      bottomPx: 80,
      sidePx: 0,
      noticesRoomPx: 422,
      maxPanelPx: 418,
      areButtonsHidden: false,
    });
  });

  it("open, the map keeps its buttons and leaves its sides to them", () => {
    expect(liveLayout(OPEN)).toMatchObject({
      bottomPx: 418,
      sidePx: 56,
      maxPanelPx: 418,
      areButtonsHidden: false,
    });
  });

  it.each([
    ["a title of two lines", 93],
    ["a second line of buttons", 146],
  ])("at 390 x 664, four points of the list fit with %s", (_, closedPx) => {
    const { maxPanelPx } = liveLayout({ ...OPEN, closedPx });
    const seekRowPx = closedPx === 93 ? SEEK_ROW_PX : 0;
    expect(maxPanelPx - closedPx - seekRowPx).toBeGreaterThanOrEqual(4 * ROW_PX);
  });

  it("at 375 x 553, the buttons of the map still fit with a second line of buttons", () => {
    expect(liveLayout({ ...OPEN, screenPx: 553, closedPx: 159 }).areButtonsHidden).toBe(false);
  });

  it("with a large text, the buttons of the map ask for more room", () => {
    const large = { ...COMPACT, remPx: 24 };
    expect(liveLayout(large).noticesRoomPx).toBe(664 - 54 - 80 - 132);
    expect(liveLayout({ ...large, isOpen: true }).sidePx).toBe(84);
    // It leaves 130 px: enough for the zoom, and not for "Centrar en mí".
    expect(liveLayout({ ...large, screenPx: 540, isOpen: true })).toMatchObject({
      bottomPx: 356,
      areButtonsHidden: true,
    });
  });

  it("on its side, the list comes before the buttons of the map", () => {
    const { bottomPx, sidePx, areButtonsHidden } = liveLayout({ ...OPEN, screenPx: 375 });
    expect(bottomPx).toBe(80 + 184);
    expect(areButtonsHidden).toBe(true);
    expect(sidePx).toBe(0);
  });

  it("under the header there is always room for the attribution of the map", () => {
    expect(liveLayout({ ...OPEN, screenPx: 304 }).maxPanelPx).toBe(304 - 54 - 24);
    expect(liveLayout({ ...OPEN, screenPx: 220 }).maxPanelPx).toBe(220 - 54 - 24);
  });

  it("over the map there is always height to read a notice, even over its buttons", () => {
    expect(liveLayout({ ...COMPACT, screenPx: 304 }).noticesRoomPx).toBe(80);
  });

  it.each([
    ["on its side", { ...COMPACT, screenPx: 375 }],
    ["on its side, with the bars of the browser", { ...COMPACT, screenPx: 304 }],
    ["there, with a second line of buttons", { ...COMPACT, screenPx: 304, closedPx: 146 }],
    ["with a large text", { ...COMPACT, headerPx: 81, closedPx: 140, remPx: 24 }],
  ])("the compact panel keeps its height %s", (_, sizes) => {
    const { bottomPx, noticesRoomPx } = liveLayout(sizes);
    expect(noticesRoomPx).not.toBeNull();
    expect(bottomPx).toBe(sizes.closedPx);
  });

  it.each([
    ["with less height than any phone", { ...COMPACT, screenPx: 220 }],
    ["when only the text grows", { ...COMPACT, closedPx: 535 }],
  ])("the notices go inside the panel, which covers its whole height, %s", (_, sizes) => {
    const maxPanelPx = sizes.screenPx - 54 - 24;
    expect(liveLayout(sizes)).toEqual({
      topPx: 54,
      bottomPx: maxPanelPx,
      sidePx: 0,
      noticesRoomPx: null,
      maxPanelPx,
      areButtonsHidden: true,
    });
  });

  // The buttons would jump with the place of the notices, and the panel with its limit.
  it.each([220, 304, 375, 553, 664, 844])(
    "at %s px, opening changes neither the place of the notices nor the limit of the panel",
    (screenPx) => {
      const compact = liveLayout({ ...COMPACT, screenPx });
      const open = liveLayout({ ...OPEN, screenPx });
      expect(open.noticesRoomPx).toBe(compact.noticesRoomPx);
      expect(open.maxPanelPx).toBe(compact.maxPanelPx);
    },
  );
});
