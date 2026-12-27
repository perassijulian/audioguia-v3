// The buttons of the map, between the notices and the panel.
const MAP_BUTTONS_PX = 120;
// A long notice and a bit of the next one, so it is seen that there is more to scroll.
const MIN_NOTICES_PX = 160;

interface LiveSizes {
  screenPx: number;
  headerPx: number;
  /** What the panel shows when it is closed, without the notices. */
  closedPx: number;
  noticesPx: number;
  /** The whole panel as it is now: it never passes its maximum. */
  panelPx: number;
}

export interface LiveLayout {
  topPx: number;
  bottomPx: number;
  /** For the notices over the map. `null` when they do not fit there and go inside the panel. */
  noticesRoomPx: number | null;
}

export function liveLayout(sizes: LiveSizes): LiveLayout {
  const { screenPx, headerPx, closedPx, noticesPx, panelPx } = sizes;
  // Without the height of the notices: they would go in and out of the panel without end.
  const roomPx = screenPx - headerPx - closedPx - MAP_BUTTONS_PX;
  const hasRoom = roomPx >= MIN_NOTICES_PX;
  return {
    topPx: headerPx,
    bottomPx: Math.min(hasRoom ? closedPx : closedPx + noticesPx, panelPx),
    noticesRoomPx: hasRoom ? roomPx : null,
  };
}
