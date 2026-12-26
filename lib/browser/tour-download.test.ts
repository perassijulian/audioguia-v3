import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OfflineTour, SavedState, SaveResult } from "./offline-tour";
import { createTourDownload } from "./tour-download";
import type { OfflineStatus } from "./tour-download";

const OPEN_PAGE = { version: "v1", urls: ["/audio/centro/01-uno.aaaaaaaa.mp3"] };

let isSupported: boolean;
let saved: SavedState;
let result: SaveResult;
let register: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
let persist: ReturnType<typeof vi.fn<() => Promise<unknown>>>;
let connect: ReturnType<typeof vi.fn<() => Promise<boolean>>>;
let aborter: AbortController;
let statuses: OfflineStatus[];
let tour: { [K in keyof OfflineTour]: ReturnType<typeof vi.fn<OfflineTour[K]>> };
let download: ReturnType<typeof createTourDownload>;

const types = () => statuses.map(({ type }) => type);

beforeEach(() => {
  isSupported = true;
  saved = "missing";
  result = "ready";
  register = vi.fn(async (): Promise<unknown> => undefined);
  persist = vi.fn(async (): Promise<unknown> => true);
  connect = vi.fn(async () => true);
  aborter = new AbortController();
  statuses = [];
  tour = {
    check: vi.fn<OfflineTour["check"]>(async () => saved),
    save: vi.fn<OfflineTour["save"]>(async (_used, onProgress) => {
      onProgress({ savedBytes: 4, totalBytes: 8 });
      return result;
    }),
  };
  download = createTourDownload({
    isSupported: () => isSupported,
    tour,
    register,
    connect,
    getOpenPage: () => OPEN_PAGE,
    persist,
    onStatus: (status) => statuses.push(status),
    signal: aborter.signal,
  });
});

describe("check", () => {
  it.each<SavedState>(["missing", "stale", "ready"])("reports a tour that is %s", async (state) => {
    saved = state;
    await download.check();
    expect(types()).toEqual([state]);
    expect(tour.check).toHaveBeenCalledWith(OPEN_PAGE);
    expect(persist).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
  });

  it("a saved tour without a worker is not ready: nothing would open it", async () => {
    saved = "ready";
    connect.mockResolvedValue(false);
    await download.check();
    expect(types()).toEqual(["missing"]);
  });
});

it("a browser that cannot save tours is told so, without touching the storage", async () => {
  isSupported = false;
  await download.check();
  await download.start();
  expect(types()).toEqual(["unsupported", "unsupported"]);
  expect(tour.check).not.toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
});

describe("start", () => {
  it("reports the download and then the result", async () => {
    await download.start();
    expect(statuses).toEqual([
      { type: "downloading", savedBytes: 0, totalBytes: 0 },
      { type: "downloading", savedBytes: 4, totalBytes: 8 },
      { type: "ready" },
    ]);
  });

  it.each<SaveResult>(["updated", "failed", "no-space"])("reports %s", async (outcome) => {
    result = outcome;
    await download.start();
    expect(types().at(-1)).toBe(outcome);
  });

  it("is not ready if the worker does not control the page", async () => {
    connect.mockResolvedValue(false);
    await download.start();
    expect(types()).not.toContain("ready");
    expect(types().at(-1)).toBe("failed");
  });

  it.each([
    { name: "forbids workers", error: new DOMException("", "SecurityError"), type: "unsupported" },
    { name: "cannot download it", error: new TypeError("network"), type: "failed" },
  ])("reports $type when the browser $name", async ({ error, type }) => {
    register.mockRejectedValue(error);
    await download.start();
    expect(types().at(-1)).toBe(type);
    expect(tour.save).not.toHaveBeenCalled();
  });

  it.each([
    { name: "never answers", answer: () => new Promise(() => {}) },
    { name: "refuses", answer: () => Promise.reject(new Error("no")) },
  ])("asks to keep the files, and goes on if the browser $name", async ({ answer }) => {
    persist.mockImplementation(answer);
    await download.start();
    expect(persist).toHaveBeenCalledTimes(1);
    expect(types().at(-1)).toBe("ready");
  });

  it("a second tap does not start another download", async () => {
    await Promise.all([download.start(), download.start()]);
    expect(tour.save).toHaveBeenCalledTimes(1);
    await download.start();
    expect(tour.save).toHaveBeenCalledTimes(2);
  });
});

it("says nothing after being aborted", async () => {
  const pending = [download.check(), download.start()];
  statuses = [];
  aborter.abort();
  await Promise.all(pending);
  expect(statuses).toEqual([]);
});
