import { describe, expect, it } from "vitest";
import { liveLayout } from "./live-layout";

const COMPACT = {
  screenPx: 667,
  headerPx: 68,
  closedPx: 89,
  panelPx: 89,
  remPx: 16,
  isOpen: false,
};
const OPEN = { ...COMPACT, closedPx: 269, panelPx: 479, isOpen: true };
const LIST_PX = 192;

describe("liveLayout", () => {
  it("the notices go over the map, down to its buttons", () => {
    expect(liveLayout(COMPACT)).toEqual({
      topPx: 68,
      bottomPx: 89,
      noticesRoomPx: 390,
      maxPanelPx: 479,
      areButtonsHidden: false,
    });
  });

  it("over the map there is always height to read one, even over the buttons of the map", () => {
    expect(liveLayout({ ...COMPACT, screenPx: 331 }).noticesRoomPx).toBe(80);
  });

  it.each([
    ["on its side", { ...COMPACT, screenPx: 375 }],
    ["on its side, with the bars of the browser", { ...COMPACT, screenPx: 331 }],
    ["with a large text", { ...COMPACT, headerPx: 102, closedPx: 162, panelPx: 162, remPx: 24 }],
  ])("the compact panel keeps its height %s", (_, sizes) => {
    const { bottomPx, noticesRoomPx, areButtonsHidden } = liveLayout(sizes);
    expect(noticesRoomPx).not.toBeNull();
    expect(bottomPx).toBe(sizes.closedPx);
    expect(areButtonsHidden).toBe(false);
  });

  it.each([
    ["open on its side", { ...OPEN, screenPx: 375, panelPx: 303 }],
    ["open with a large text", { ...OPEN, headerPx: 90, closedPx: 400, panelPx: 559, remPx: 24 }],
    ["when only the text grows", { ...COMPACT, headerPx: 120, closedPx: 530, panelPx: 595 }],
    ["compact, with less height than any phone", { ...COMPACT, screenPx: 240, panelPx: 168 }],
  ])("they go inside the panel, which covers its whole height, %s", (_, sizes) => {
    expect(liveLayout(sizes)).toEqual({
      topPx: sizes.headerPx,
      bottomPx: sizes.panelPx,
      noticesRoomPx: null,
      maxPanelPx: null,
      areButtonsHidden: true,
    });
  });

  it("while it closes, the list that is still in sight does not count", () => {
    expect(liveLayout({ ...COMPACT, panelPx: 595 }).bottomPx).toBe(89);
  });

  it("open, it leaves the buttons of the map in sight", () => {
    const { bottomPx, maxPanelPx, areButtonsHidden } = liveLayout(OPEN);
    expect(maxPanelPx).toBe(667 - 68 - 120);
    expect(bottomPx).toBe(maxPanelPx);
    expect(areButtonsHidden).toBe(false);
  });

  it.each([
    ["at 375 x 553", { ...OPEN, screenPx: 553 }],
    ["at 375 x 667, paused with two buttons", { ...OPEN, closedPx: 333 }],
  ])("the list comes before the buttons of the map %s", (_, sizes) => {
    const { bottomPx, maxPanelPx, areButtonsHidden } = liveLayout(sizes);
    expect(maxPanelPx).toBe(sizes.closedPx + LIST_PX);
    expect(bottomPx).toBe(maxPanelPx);
    expect(areButtonsHidden).toBe(true);
  });

  it("under the header there is always room for the attribution of the map", () => {
    const sizes = { ...OPEN, screenPx: 553, closedPx: 333 };
    expect(liveLayout(sizes).maxPanelPx).toBe(553 - 68 - 24);
    expect(liveLayout({ ...sizes, headerPx: 98 }).maxPanelPx).toBe(553 - 98 - 24);
  });

  it.each([375, 553, 667, 844])(
    "at %s px, the panel does not grow when it starts to close, nor shrink after a drag up",
    (screenPx) => {
      const compactMaxPx = liveLayout({ ...COMPACT, screenPx }).maxPanelPx;
      const open = liveLayout({ ...OPEN, screenPx, panelPx: screenPx - 72 });
      expect(compactMaxPx).not.toBeNull();
      expect(compactMaxPx).toBeLessThanOrEqual(open.maxPanelPx ?? open.bottomPx);
    },
  );

  it("while it opens, the map goes at once to its last place", () => {
    const bottomAt = (panelPx: number) => liveLayout({ ...OPEN, panelPx }).bottomPx;
    expect(bottomAt(300)).toBe(bottomAt(479));
  });

  // What the panel says comes and goes, and the buttons would jump with the place of the notices.
  it.each([331, 375, 500, 536, 553, 667])(
    "at %s px, what the panel says does not change the place of the notices",
    (screenPx) => {
      const isInPanel = (sizes: typeof OPEN, closedPx: number) =>
        liveLayout({ ...sizes, screenPx, closedPx }).noticesRoomPx === null;
      expect(isInPanel(OPEN, 193)).toBe(isInPanel(OPEN, 317));
      expect(isInPanel(COMPACT, 89)).toBe(isInPanel(COMPACT, 108));
    },
  );
});
