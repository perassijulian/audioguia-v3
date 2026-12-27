import { describe, expect, it } from "vitest";
import { liveLayout } from "./live-layout";

const PHONE = {
  screenPx: 667,
  headerPx: 68,
  closedPx: 269,
  panelPx: 269,
  remPx: 16,
  isOpen: false,
};

describe("liveLayout", () => {
  it("the notices go over the map, down to its buttons", () => {
    expect(liveLayout(PHONE)).toEqual({
      topPx: 68,
      bottomPx: 269,
      noticesRoomPx: 210,
      maxPanelPx: 479,
    });
  });

  it("also with the bars of the browser, which leave less height", () => {
    expect(liveLayout({ ...PHONE, screenPx: 553 }).noticesRoomPx).toBe(96);
  });

  it("over the map there is always height to read one, even over the buttons of the map", () => {
    expect(liveLayout({ ...PHONE, screenPx: 553, closedPx: 317 }).noticesRoomPx).toBe(80);
  });

  it.each([
    ["on its side", { ...PHONE, screenPx: 375, panelPx: 303 }],
    ["with a large text", { ...PHONE, headerPx: 90, closedPx: 400, panelPx: 559, remPx: 24 }],
    ["when only the text grows", { ...PHONE, headerPx: 120, closedPx: 530, panelPx: 595 }],
  ])("they go inside the panel, which covers its whole height, %s", (_, sizes) => {
    expect(liveLayout(sizes)).toEqual({
      topPx: sizes.headerPx,
      bottomPx: sizes.panelPx,
      noticesRoomPx: null,
      maxPanelPx: null,
    });
  });

  it("while it closes, the list that is still in sight does not count", () => {
    expect(liveLayout({ ...PHONE, panelPx: 595 }).bottomPx).toBe(269);
  });

  it("open, it leaves the buttons of the map in sight", () => {
    const { topPx, bottomPx } = liveLayout({ ...PHONE, isOpen: true, panelPx: 479 });
    expect(PHONE.screenPx - topPx - bottomPx).toBe(120);
  });

  it("while it opens, the map goes at once to its last place", () => {
    const bottomAt = (panelPx: number) => liveLayout({ ...PHONE, isOpen: true, panelPx }).bottomPx;
    expect(bottomAt(300)).toBe(bottomAt(479));
  });

  // The distance and other lines come and go with the GPS. If the place depended on them, the buttons
  // would jump.
  it.each([375, 500, 536, 553, 667])(
    "at %s px, what the panel says does not change the place of the notices",
    (screenPx) => {
      const isInPanel = (closedPx: number) =>
        liveLayout({ ...PHONE, screenPx, closedPx }).noticesRoomPx === null;
      expect(isInPanel(193)).toBe(isInPanel(317));
    },
  );
});
