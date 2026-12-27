/**
 * What the map keeps in sight: the point that the panel names, what the person left there by hand, or the
 * person, who it follows.
 */
export type MapHold = "tour" | "hand" | "person";

type Padding = [xPx: number, yPx: number];

const EDGE_PX = 40;
const MIN_FREE_HEIGHT_PX = 120;
// A reading of the GPS and a zoom at the same time leave the map a few pixels away.
const CENTERED_PX = 10;

/** After any move. A zoom with its buttons keeps the center, and a drag does not. */
export function holdAfterMove(hold: MapHold, fromPersonPx: number): MapHold {
  return hold === "person" && fromPersonPx > CENTERED_PX ? "hand" : hold;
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
