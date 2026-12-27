import { MaplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { Util } from "leaflet";
import type { Map as LeafletMap } from "leaflet";
import { setWorkerUrl } from "maplibre-gl";
import { BASE_STYLE } from "@/lib/map/base-style";

// Turbopack emits the file because it finds this exact call.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

class BaseLayer extends MaplibreGL {
  declare protected _resizeContainer: () => void;
  declare protected _zoomEnd: () => void;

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
    // Without an answer from the server it would cover the map with the color of the land.
    container.style.visibility = "hidden";
    this.getMaplibreMap().on("sourcedata", ({ tile }) => {
      if (tile) container.style.visibility = "";
    });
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

export const createBaseLayer = () =>
  new BaseLayer({ style: BASE_STYLE, interactive: false, attributionControl: false });
