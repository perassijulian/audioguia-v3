import { describe, expect, it, vi } from "vitest";
import { createScreenWakeLock } from "./wake-lock";
import type { WakeLockResult } from "./wake-lock";

class FakeDocument extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const fakeSentinel = () => ({ released: false, release: vi.fn(async () => {}) });

function setup() {
  const doc = new FakeDocument();
  const request = vi.fn(async (type: string) => {
    void type;
    return fakeSentinel();
  });
  const nav = { wakeLock: { request } } as unknown as Navigator;
  const onLaterResult = vi.fn<(result: WakeLockResult) => void>();
  const lock = createScreenWakeLock(onLaterResult, nav, doc as unknown as Document);
  const changeVisibility = (state: DocumentVisibilityState) => {
    doc.visibilityState = state;
    doc.dispatchEvent(new Event("visibilitychange"));
  };
  return { lock, request, changeVisibility, onLaterResult };
}

describe("createScreenWakeLock", () => {
  it("unsupported", async () => {
    const doc = new FakeDocument() as unknown as Document;
    const lock = createScreenWakeLock(() => {}, {} as Navigator, doc);
    expect(await lock.acquire()).toBe("unsupported");
  });

  it("denied", async () => {
    const { lock, request } = setup();
    request.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
    expect(await lock.acquire()).toBe("denied");
  });

  it("active", async () => {
    const { lock, request } = setup();
    expect(await lock.acquire()).toBe("active");
    expect(request.mock.calls).toEqual([["screen"]]);
  });

  it("re-acquires when visible again", async () => {
    const { lock, request, changeVisibility } = setup();
    await lock.acquire();
    changeVisibility("hidden");
    expect(request).toHaveBeenCalledTimes(1);
    changeVisibility("visible");
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("release frees the re-acquired lock", async () => {
    const { lock, request, changeVisibility } = setup();
    const first = { ...fakeSentinel(), released: true };
    const second = fakeSentinel();
    request.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await lock.acquire();
    changeVisibility("visible");
    await flush();
    expect(second.release).not.toHaveBeenCalled();
    await lock.release();
    expect(second.release).toHaveBeenCalledTimes(1);
  });

  it("a previous lock that is still active is freed when the new one arrives", async () => {
    const { lock, request, changeVisibility } = setup();
    const first = fakeSentinel();
    request.mockResolvedValueOnce(first);
    await lock.acquire();
    changeVisibility("visible");
    await flush();
    expect(first.release).toHaveBeenCalledTimes(1);
  });

  it("does not re-acquire after release", async () => {
    const { lock, request, changeVisibility } = setup();
    const sentinel = fakeSentinel();
    request.mockResolvedValueOnce(sentinel);
    await lock.acquire();
    await lock.release();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    changeVisibility("visible");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("release during a pending request frees the lock when it arrives", async () => {
    const { lock, request, changeVisibility } = setup();
    const sentinel = fakeSentinel();
    const pending = Promise.withResolvers<typeof sentinel>();
    request.mockReturnValueOnce(pending.promise);
    const acquired = lock.acquire();
    await lock.release();
    pending.resolve(sentinel);
    await acquired;
    expect(sentinel.release).toHaveBeenCalledTimes(1);
    changeVisibility("visible");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("the first result is only returned by acquire", async () => {
    const { lock, onLaterResult } = setup();
    await lock.acquire();
    expect(onLaterResult).not.toHaveBeenCalled();
  });

  it("reports a denied re-acquire and then an active one", async () => {
    const { lock, request, changeVisibility, onLaterResult } = setup();
    expect(await lock.acquire()).toBe("active");

    request.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
    changeVisibility("hidden");
    changeVisibility("visible");
    await flush();
    expect(onLaterResult.mock.calls).toEqual([["denied"]]);

    changeVisibility("hidden");
    changeVisibility("visible");
    await flush();
    expect(onLaterResult.mock.calls).toEqual([["denied"], ["active"]]);
  });

  it.each(["granted", "denied"])(
    "reports nothing when a re-acquire is %s after release",
    async (outcome) => {
      const { lock, request, changeVisibility, onLaterResult } = setup();
      await lock.acquire();
      const pending = Promise.withResolvers<ReturnType<typeof fakeSentinel>>();
      request.mockReturnValueOnce(pending.promise);
      changeVisibility("visible");
      await lock.release();
      if (outcome === "granted") pending.resolve(fakeSentinel());
      else pending.reject(new DOMException("", "NotAllowedError"));
      await flush();
      expect(request).toHaveBeenCalledTimes(2);
      expect(onLaterResult).not.toHaveBeenCalled();
    },
  );
});
