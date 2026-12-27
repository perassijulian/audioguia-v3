// "pending" until everything it asked for arrives or fails.
export type BackgroundState = "pending" | "failed" | "done";

export interface Background<Map> {
  addTo(map: Map): unknown;
  remove(): unknown;
  state(): BackgroundState;
  // Asks again for what is missing. Returns `false` if it needs to be replaced.
  repair(): boolean;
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

// The background is only a help: without it, the map goes on. What failed is asked for again when
// the connection comes back or the map moves, because with a weak signal the browser may never tell.
// `load` receives what to call each time the background stops being pending. Returns what removes
// it, also if it has not loaded yet.
export function addBackground<Map extends MovableMap>(
  map: Map,
  load: (onSettled: () => void) => Promise<Background<Map>>,
  network: Network = window,
): () => void {
  let background: Background<Map> | null = null;
  let isLoading = false;
  let isStopped = false;
  let hasWarned = false;
  let isRetryWanted = false;
  let triedAt = 0;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;

  const warn = (error: unknown) => {
    if (!hasWarned) console.warn("The map has no background", error);
    hasWarned = true;
  };

  const tryToAdd = async () => {
    isLoading = true;
    background?.remove();
    background = null;
    try {
      const loaded = await load(onSettled);
      if (!isStopped) show(loaded);
    } catch (error) {
      if (!isStopped) warn(error);
    }
    isLoading = false;
    onSettled();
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

  const stateNow = (): BackgroundState => {
    if (isLoading) return "pending";
    return background === null ? "failed" : background.state();
  };

  const retry = () => {
    retryTimer = undefined;
    const state = stateNow();
    // It stays wanted, and `onSettled` comes back here.
    if (state === "pending") return;
    isRetryWanted = false;
    if (state === "done") return;
    triedAt = Date.now();
    if (!background?.repair()) void tryToAdd();
  };
  const scheduleRetry = () => {
    retryTimer ??= setTimeout(retry, Math.max(0, triedAt + RETRY_EVERY_MS - Date.now()));
  };
  const onSettled = () => {
    if (isRetryWanted && !isStopped) scheduleRetry();
  };
  const askForRetry = () => {
    isRetryWanted = true;
    scheduleRetry();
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
  triedAt = Date.now();
  void tryToAdd();
  return stop;
}
