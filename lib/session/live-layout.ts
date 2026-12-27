// The height of the buttons of the map, with their margins. The zoom does not change with the size of the
// text, and is the highest one with the usual size. "Centrar en mí", over the attribution, grows with it.
const ZOOM_PX = 108;
const CENTER_BUTTON_REM = 5.5;
// What those buttons take from each side of the map, over the usual edge.
const MAP_BUTTONS_SIDE_REM = 3.5;
// To read a notice, scrolling if it is longer.
const MIN_NOTICES_PX = 80;
/** What the part that opens never shrinks below. On its side, a phone still shows the point in the map. */
export const MIN_OPEN_PART_REM = 11.5;
// The open panel leaves the rest to the header and the map.
const OPEN_PANEL_PART = 0.63;
// Between the header and the panel at its highest: the attribution of the map is always in sight.
const ATTRIBUTION_REM = 1.5;
// The header, the compact panel with a title of two lines and a notice, with the texts of the app. By the
// size of the text and not by the real height of the panel: that one changes with what it says.
const USUAL_REM = 14.5;

interface LiveSizes {
  screenPx: number;
  /** Down to its lower edge. */
  headerPx: number;
  /** The part of the panel that is always in sight, without the notices. It is the same when it opens. */
  closedPx: number;
  remPx: number;
  isOpen: boolean;
}

export interface LiveLayout {
  topPx: number;
  bottomPx: number;
  /** For the buttons of the map, when there is little of it. */
  sidePx: number;
  /**
   * For the notices over the map. `null` when they do not fit there: they go inside the panel, which
   * then always takes its maximum height, so a new notice moves nothing.
   */
  noticesRoomPx: number | null;
  /** Compact too, for when it is dragged and while it closes. */
  maxPanelPx: number;
  /** The zoom and "Centrar en mí" do not fit between the header and the panel. */
  areButtonsHidden: boolean;
}

export function liveLayout(sizes: LiveSizes): LiveLayout {
  const { screenPx, headerPx, closedPx, remPx, isOpen } = sizes;
  const mapButtonsPx = Math.max(ZOOM_PX, CENTER_BUTTON_REM * remPx);
  const freePx = screenPx - headerPx - closedPx;
  // The text can also grow without changing the `rem`.
  const hasRoom = screenPx >= USUAL_REM * remPx && freePx >= MIN_NOTICES_PX;

  const highestPx = screenPx - headerPx - ATTRIBUTION_REM * remPx;
  // The list comes before the buttons of the map.
  const openPx = Math.max(
    Math.round(screenPx * OPEN_PANEL_PART),
    closedPx + MIN_OPEN_PART_REM * remPx,
  );
  const maxPanelPx = hasRoom ? Math.min(openPx, highestPx) : highestPx;
  // Open, where the panel will end: it takes a while to get there, and the map would follow it step by
  // step. The height of the open part always takes it to the maximum.
  const bottomPx = isOpen || !hasRoom ? maxPanelPx : closedPx;
  const areButtonsHidden = screenPx - headerPx - bottomPx < mapButtonsPx;
  return {
    topPx: headerPx,
    bottomPx,
    sidePx: isOpen && !areButtonsHidden ? MAP_BUTTONS_SIDE_REM * remPx : 0,
    noticesRoomPx: hasRoom ? Math.max(freePx - mapButtonsPx, MIN_NOTICES_PX) : null,
    maxPanelPx,
    areButtonsHidden,
  };
}
