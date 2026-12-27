// The buttons of the map, between the notices and the panel.
const MAP_BUTTONS_PX = 120;
// To read a notice, scrolling if it is longer.
const MIN_NOTICES_PX = 80;
/** What the open list never shrinks below. */
export const MIN_LIST_REM = 12;
// Between the header and the panel at its highest: the attribution of the map is always in sight.
const ATTRIBUTION_REM = 1.5;
// The header, the compact panel with a title of two lines and a notice, with the texts of the app. By the
// size of the text and not by the real height of the panel: that one changes with what it says.
const COMPACT_USUAL_REM = 16;
// The same with the open panel, without its list.
const OPEN_USUAL_REM = 26;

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
  /** Compact too, for when it is dragged and while it closes. `null` for the one of its CSS. */
  maxPanelPx: number | null;
  /** The zoom and "Centrar en mí" do not fit between the header and the panel. */
  areButtonsHidden: boolean;
}

export function liveLayout(sizes: LiveSizes): LiveLayout {
  const { screenPx, headerPx, closedPx, panelPx, remPx, isOpen } = sizes;
  const freePx = screenPx - headerPx - closedPx;
  const usualPx = isOpen ? OPEN_USUAL_REM * remPx + MAP_BUTTONS_PX : COMPACT_USUAL_REM * remPx;
  // The text can also grow without changing the `rem`.
  const hasRoom = screenPx >= usualPx && freePx >= MIN_NOTICES_PX;

  // The list comes before the buttons of the map.
  const highestPx = Math.min(
    Math.max(screenPx - headerPx - MAP_BUTTONS_PX, closedPx + MIN_LIST_REM * remPx),
    screenPx - headerPx - ATTRIBUTION_REM * remPx,
  );
  const maxPanelPx = hasRoom ? highestPx : null;
  // Open, where the panel will end: it takes a while to get there, and the map would follow it step by
  // step. The height of the open list always takes it to the maximum in a phone.
  const roomyBottomPx = isOpen ? highestPx : Math.min(closedPx, panelPx);
  const bottomPx = hasRoom ? roomyBottomPx : panelPx;
  return {
    topPx: headerPx,
    bottomPx,
    noticesRoomPx: hasRoom ? Math.max(freePx - MAP_BUTTONS_PX, MIN_NOTICES_PX) : null,
    maxPanelPx,
    areButtonsHidden: screenPx - headerPx - bottomPx < MAP_BUTTONS_PX,
  };
}
