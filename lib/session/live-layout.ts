// The buttons of the map, between the notices and the panel.
const MAP_BUTTONS_PX = 120;
// To read a notice, scrolling if it is longer.
const MIN_NOTICES_PX = 80;
// The header, the open panel without its list and a notice, with the texts of the app. With less than
// this, the open panel needs the whole screen. By the size of the text and not by the real height of the
// panel: that one changes when it opens and with what it says.
const USUAL_HEIGHT_REM = 26;

interface LiveSizes {
  screenPx: number;
  headerPx: number;
  /** The part of the panel over the list, without the notices. */
  closedPx: number;
  /** The whole panel as it is now: it never passes its maximum. */
  panelPx: number;
  remPx: number;
  isOpen: boolean;
}

export interface LiveLayout {
  topPx: number;
  bottomPx: number;
  /**
   * For the notices over the map. `null` when they do not fit there: they go inside the panel, which
   * then always takes its maximum height, so a new notice moves nothing.
   */
  noticesRoomPx: number | null;
  /** With this, the buttons of the map fit over the open panel. `null` when there is no room. */
  maxPanelPx: number | null;
}

export function liveLayout(sizes: LiveSizes): LiveLayout {
  const { screenPx, headerPx, closedPx, panelPx, remPx, isOpen } = sizes;
  const freePx = screenPx - headerPx - closedPx;
  const hasRoom =
    screenPx >= USUAL_HEIGHT_REM * remPx + MAP_BUTTONS_PX &&
    // The text can also grow without changing the `rem`.
    freePx >= MIN_NOTICES_PX;
  if (!hasRoom) {
    return { topPx: headerPx, bottomPx: panelPx, noticesRoomPx: null, maxPanelPx: null };
  }
  const maxPanelPx = screenPx - headerPx - MAP_BUTTONS_PX;
  return {
    topPx: headerPx,
    // Where the panel will end, because it takes a while to get there and the map would follow it
    // step by step. The height of the open list always takes it to the maximum in a phone.
    bottomPx: isOpen ? maxPanelPx : Math.min(closedPx, panelPx),
    noticesRoomPx: Math.max(freePx - MAP_BUTTONS_PX, MIN_NOTICES_PX),
    maxPanelPx,
  };
}
