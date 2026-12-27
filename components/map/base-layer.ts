import { MaplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { Util } from "leaflet";
import type { Map as LeafletMap } from "leaflet";
import { setWorkerUrl } from "maplibre-gl";
import type { Background } from "@/lib/map/add-background";
import { BASE_SOURCE, BASE_STYLE } from "@/lib/map/base-style";
import { watchDrawing } from "@/lib/map/watch-drawing";

// Turbopack emits the file because it finds this exact call.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

class BaseLayer extends MaplibreGL implements Background<LeafletMap> {
  declare protected _resizeContainer: () => void;
  declare protected _zoomEnd: () => void;

  private drawing: ReturnType<typeof watchDrawing> | null = null;
  onSettled = () => {};

  state = () => this.drawing?.state() ?? "pending";
  repair = () => this.drawing?.repair() ?? false;

  onAdd(map: LeafletMap): this {
    try {
      super.onAdd(map);
    } catch (error) {
      // Leaflet already counts it as added, and would ask it to remove a map that does not exist.
      this.getContainer().remove();
      this.onRemove = () => this;
      this.remove();
      throw error;
    }
    const container = this.getContainer();
    // The points have their own names and the list has all of them.
    container.setAttribute("aria-hidden", "true");
    this.drawing = watchDrawing(this.getMaplibreMap(), BASE_SOURCE, container, this.onSettled);
    return this;
  }

  // The one of the library fails if the map is removed before the next frame.
  protected _transitionEnd(): void {
    Util.requestAnimFrame(() => {
      if (!this._map) return;
      this._resizeContainer();
      this._zoomEnd();
    });
  }
}

export function createBaseLayer(onSettled: () => void): BaseLayer {
  const layer = new BaseLayer({ style: BASE_STYLE, interactive: false, attributionControl: false });
  layer.onSettled = onSettled;
  return layer;
}
