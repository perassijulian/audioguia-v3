import type { BackgroundState } from "./add-background";

interface TileId {
  x: number;
  y: number;
  z: number;
}

interface DrawingEvent {
  tile?: { tileID: { canonical: TileId } };
  error?: unknown;
}

type DrawingEventType =
  | "sourcedataloading"
  | "sourcedata"
  | "error"
  | "idle"
  | "webglcontextlost"
  | "webglcontextrestored";

interface Drawing {
  on(type: DrawingEventType, listener: (event: DrawingEvent) => void): unknown;
  refreshTiles(source: string, tiles: TileId[]): void;
  triggerRepaint(): void;
}

const keyOf = ({ x, y, z }: TileId) => `${z}/${x}/${y}`;

// Follows what a MapLibre map could draw. While it has no tile it stays hidden, because it would
// cover the map with the color of the land.
export function watchDrawing(
  drawing: Drawing,
  source: string,
  container: { style: { visibility: string } },
  onSettled: () => void,
) {
  let state: BackgroundState = "pending";
  let isDrawn = false;
  const failedTiles = new Map<string, TileId>();

  const settle = (next: BackgroundState) => {
    state = next;
    onSettled();
  };
  const hide = () => {
    isDrawn = false;
    failedTiles.clear();
    container.style.visibility = "hidden";
  };

  hide();
  drawing.on("sourcedataloading", () => {
    state = "pending";
  });
  drawing.on("sourcedata", ({ tile }) => {
    if (!tile) return;
    failedTiles.delete(keyOf(tile.tileID.canonical));
    if (isDrawn) return;
    isDrawn = true;
    state = "pending";
    container.style.visibility = "";
  });
  drawing.on("error", ({ error, tile }) => {
    // What MapLibre does when nobody listens.
    console.error(error);
    if (tile) failedTiles.set(keyOf(tile.tileID.canonical), tile.tileID.canonical);
    if (!isDrawn) settle("failed");
  });
  // Nothing else is on its way.
  drawing.on("idle", () => {
    if (isDrawn) settle(failedTiles.size > 0 ? "failed" : "done");
  });
  // The phone can take the graphics away in the background, and not give them back. If it does,
  // MapLibre starts again from the beginning.
  drawing.on("webglcontextlost", () => {
    hide();
    settle("failed");
  });
  drawing.on("webglcontextrestored", () => {
    state = "pending";
  });

  return {
    state: () => state,
    // Asks again for the tiles that failed, and leaves the others as they are. Returns `false` if
    // nothing is drawn: then the cause can be any other, and a new map is needed.
    repair(): boolean {
      if (!isDrawn) return false;
      const tiles = [...failedTiles.values()];
      failedTiles.clear();
      state = "pending";
      drawing.refreshTiles(source, tiles);
      // If they are no longer in view it asks for nothing, and only a new frame says so.
      drawing.triggerRepaint();
      return true;
    },
  };
}
