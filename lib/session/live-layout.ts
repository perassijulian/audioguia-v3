// The buttons of the map, between the notices and the panel.
const MAP_BUTTONS_PX = 120;
// To read a notice, scrolling if it is longer.
const MIN_NOTICES_PX = 80;
// The header, the closed panel and a notice, with the texts of the app. By the size of the text and not
// by the real height of the panel: that one changes with each reading of the GPS.
const USUAL_HEIGHT_REM = 26;

interface LiveSizes {
  screenPx: number;
  headerPx: number;
  /** What the panel shows when it is closed, without the notices. */
  closedPx: number;
  /** The whole panel as it is now: it never passes its maximum. */
  panelPx: number;
  remPx: number;
}

export interface LiveLayout {
  topPx: number;
  bottomPx: number;
  /**
   * For the notices over the map. `null` when they do not fit there: they go inside the panel, which
   * then always takes its maximum height, so a new notice moves nothing.
   */
  noticesRoomPx: number | null;
}

export function liveLayout(sizes: LiveSizes): LiveLayout {
  const { screenPx, headerPx, closedPx, panelPx, remPx } = sizes;
  const freePx = screenPx - headerPx - closedPx;
  const hasRoom =
    screenPx >= USUAL_HEIGHT_REM * remPx + MAP_BUTTONS_PX &&
    // The text can also grow without changing the `rem`.
    freePx >= MIN_NOTICES_PX;
  return {
    topPx: headerPx,
    bottomPx: hasRoom ? Math.min(closedPx, panelPx) : panelPx,
    noticesRoomPx: hasRoom ? Math.max(freePx - MAP_BUTTONS_PX, MIN_NOTICES_PX) : null,
  };
}
