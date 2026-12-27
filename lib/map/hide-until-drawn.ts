interface Drawing {
  on(
    type: "sourcedata" | "error",
    listener: (event: { tile?: unknown; error?: unknown }) => void,
  ): unknown;
}

// Without an answer from the server, the drawing would cover the map with the color of the land.
// Returns whether it has nothing to show and something failed.
export function hideUntilDrawn(
  drawing: Drawing,
  container: { style: { visibility: string } },
): () => boolean {
  let isDrawn = false;
  let hasError = false;

  container.style.visibility = "hidden";
  drawing.on("sourcedata", ({ tile }) => {
    if (!tile) return;
    isDrawn = true;
    container.style.visibility = "";
  });
  drawing.on("error", ({ error }) => {
    hasError = true;
    // What MapLibre does when nobody listens.
    console.error(error);
  });
  return () => hasError && !isDrawn;
}
