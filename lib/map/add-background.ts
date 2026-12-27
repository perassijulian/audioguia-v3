export interface Background<Map> {
  addTo(map: Map): unknown;
  remove(): unknown;
  // Got no answer and shows nothing.
  hasFailed(): boolean;
}

interface MovableMap {
  on(type: "moveend", listener: () => void): unknown;
  off(type: "moveend", listener: () => void): unknown;
}

interface Network {
  addEventListener(type: "online", listener: () => void): void;
  removeEventListener(type: "online", listener: () => void): void;
}

const RETRY_EVERY_MS = 5000;

// The background is only a help: without it, the map goes on. If its code or its server do not
// answer, it tries again when the connection comes back or the map moves, because with a weak signal
// the browser may never tell. Returns what removes it, also if it has not loaded yet.
export function addBackground<Map extends MovableMap>(
  map: Map,
  load: () => Promise<Background<Map>>,
  network: Network = window,
): () => void {
  let background: Background<Map> | null = null;
  let isLoading = false;
  let isStopped = false;
  let hasWarned = false;
  let triedAt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const warn = (error: unknown) => {
    if (!hasWarned) console.warn("The map has no background", error);
    hasWarned = true;
  };

  const tryToAdd = async () => {
    isLoading = true;
    triedAt = Date.now();
    background?.remove();
    background = null;
    try {
      const loaded = await load();
      if (!isStopped) show(loaded);
    } catch (error) {
      if (!isStopped) warn(error);
    } finally {
      isLoading = false;
    }
  };

  const show = (loaded: Background<Map>) => {
    try {
      loaded.addTo(map);
      background = loaded;
    } catch (error) {
      // This browser cannot draw it, and trying again would not change that.
      warn(error);
      stop();
    }
  };

  const retry = () => {
    retryTimer = undefined;
    if (isLoading || background?.hasFailed() === false) return;
    void tryToAdd();
  };
  const askForRetry = () => {
    retryTimer ??= setTimeout(retry, Math.max(0, triedAt + RETRY_EVERY_MS - Date.now()));
  };

  const stop = () => {
    isStopped = true;
    clearTimeout(retryTimer);
    map.off("moveend", askForRetry);
    network.removeEventListener("online", askForRetry);
    background?.remove();
    background = null;
  };

  map.on("moveend", askForRetry);
  network.addEventListener("online", askForRetry);
  void tryToAdd();
  return stop;
}
