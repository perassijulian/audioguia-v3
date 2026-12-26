export type WakeLockResult = "active" | "unsupported" | "denied";

export interface ScreenWakeLock {
  acquire(): Promise<WakeLockResult>;
  release(): Promise<void>;
}

export function createScreenWakeLock(
  onLaterResult: (result: WakeLockResult) => void,
  nav: Navigator = navigator,
  doc: Document = document,
): ScreenWakeLock {
  let isWanted = false;
  let sentinel: WakeLockSentinel | null = null;

  const requestLock = async (): Promise<WakeLockResult> => {
    let next: WakeLockSentinel;
    try {
      next = await nav.wakeLock.request("screen");
    } catch {
      return "denied";
    }
    if (!isWanted) {
      await next.release();
      return "active";
    }
    const previous = sentinel;
    sentinel = next;
    if (previous && !previous.released) await previous.release();
    return "active";
  };

  const reacquire = async () => {
    const result = await requestLock();
    if (isWanted) onLaterResult(result);
  };

  const onVisibilityChange = () => {
    if (doc.visibilityState === "visible") void reacquire();
  };

  return {
    async acquire() {
      if (!nav.wakeLock) return "unsupported";
      isWanted = true;
      const result = await requestLock();
      if (result === "active" && isWanted) {
        doc.addEventListener("visibilitychange", onVisibilityChange);
      }
      return result;
    },
    async release() {
      isWanted = false;
      doc.removeEventListener("visibilitychange", onVisibilityChange);
      const held = sentinel;
      sentinel = null;
      await held?.release();
    },
  };
}
