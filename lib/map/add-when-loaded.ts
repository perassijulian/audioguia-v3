interface MapLayer<Map> {
  addTo(map: Map): unknown;
  remove(): unknown;
}

// The background is only a help: if its code does not load or the browser cannot draw it, the map
// goes on without it. Returns what removes the layer, also if it has not loaded yet.
export function addWhenLoaded<Map>(
  map: Map,
  load: () => Promise<MapLayer<Map>>,
): () => void {
  let isRemoved = false;
  let added: MapLayer<Map> | null = null;

  load()
    .then((layer) => {
      if (isRemoved) return;
      layer.addTo(map);
      added = layer;
    })
    .catch((error: unknown) => console.warn("The map has no background", error));

  return () => {
    isRemoved = true;
    added?.remove();
  };
}
