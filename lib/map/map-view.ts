/**
 * What the map keeps in sight: the point that the panel names, what the person left there by hand, or the
 * person, who it follows.
 */
export type MapHold = "tour" | "hand" | "person";

type Padding = [xPx: number, yPx: number];

const EDGE_PX = 40;
const MIN_FREE_HEIGHT_PX = 120;
// A pinch around the person never leaves them right in the middle.
const CENTERED_PX = 10;

/** `zoom`, with the buttons. `other`, like the popup of a marker or its focus with the tabulator. */
export type MoveCause = "pinch" | "zoom" | "other";

/**
 * After a move that the app did not make. Dragging and the arrow keys are not here: they take the map from
 * their beginning. `fromPersonPx` is `null` without a position.
 */
export function holdAfterMove(
  hold: MapHold,
  cause: MoveCause,
  fromPersonPx: number | null,
): MapHold {
  if (hold === "tour") return cause === "pinch" ? "hand" : "tour";
  // After the buttons of the zoom, the map goes back to the person.
  if (hold === "hand" || cause === "zoom") return hold;
  if (cause === "pinch") {
    return fromPersonPx !== null && fromPersonPx <= CENTERED_PX ? "person" : "hand";
  }
  return fromPersonPx !== null && fromPersonPx > CENTERED_PX ? "tour" : "person";
}

// On a low screen the padding cannot take the whole height: Leaflet would zoom out to see the world.
export function fitPadding(coveredPx: number, mapHeightPx: number): Padding {
  const maxPx = Math.max(0, (mapHeightPx - MIN_FREE_HEIGHT_PX) / 2);
  return [EDGE_PX, Math.min(coveredPx + EDGE_PX, maxPx)];
}

// For one point the zoom does not change, so in the lowest screens it can be right in the middle.
export function pointPadding({
  coveredPx,
  sidePx,
  mapHeightPx,
}: {
  coveredPx: number;
  sidePx: number;
  mapHeightPx: number;
}): Padding {
  return [EDGE_PX + sidePx, Math.min(coveredPx + EDGE_PX, mapHeightPx / 2)];
}
