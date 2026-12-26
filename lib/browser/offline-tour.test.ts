import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeCaches } from "../offline/fake-caches";
import { fakePage } from "../offline/fake-page";
import { cacheNameFor } from "../offline/files";
import { createOfflineTour } from "./offline-tour";
import type { OfflineTour, OpenPage, SaveProgress } from "./offline-tour";

const ORIGIN = "https://guia.test";
const PAGE = "/recorridos/centro/en-vivo";
const LIST = "/recorridos/centro/archivos.json";
const APP = "/_next/static/chunks/app.js";
const MAP = "/_next/static/chunks/map.js";
const FONT = "/_next/static/media/geist.woff2";
const UNO = "/audio/centro/01-uno.aaaaaaaa.mp3";
const DOS = "/audio/centro/02-dos.bbbbbbbb.mp3";
const UNO_NEW = "/audio/centro/01-uno.cccccccc.mp3";
const APP_NEW = "/_next/static/chunks/app2.js";

const V1 = "1111111111111111";
const V2 = "2222222222222222";

const USED: OpenPage = { version: V1, urls: [`${ORIGIN}${APP}`, UNO, DOS] };
const USED_NEW: OpenPage = { version: V2, urls: [`${ORIGIN}${APP_NEW}`, UNO_NEW, DOS] };
const FILES = [APP, MAP, FONT, UNO, DOS];

const html = (version: string, ...urls: string[]) =>
  fakePage({
    version,
    scripts: urls.filter((url) => url.startsWith("/_next/")),
    data: JSON.stringify({ version, urls }),
  });

let site: Record<string, () => Response>;
let caches: FakeCaches;
let fetch: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;
let isShared: boolean;
let onProgress: ReturnType<typeof vi.fn<(progress: SaveProgress) => void>>;
let tour: OfflineTour;

// Every file weighs 4 bytes.
function publish(version: string, page: string, files: string[]) {
  site = Object.fromEntries(files.map((url) => [url, () => new Response("file")]));
  site[PAGE] = () => new Response(page, { headers: { Vary: "rsc" } });
  site[LIST] = () =>
    Response.json({ version, files: files.map((url) => ({ url, bytes: 4 })) });
}

const publishFirst = () => publish(V1, html(V1, APP, UNO, DOS), FILES);
const publishSecond = () =>
  publish(V2, html(V2, APP_NEW, UNO_NEW, DOS), [APP_NEW, MAP, FONT, UNO_NEW, DOS]);
// A coordinate or a title changed: no file has another name.
const publishOnlyData = () => publish(V2, html(V2, APP, UNO, DOS), FILES);

const save = (used = USED, signal = new AbortController().signal) =>
  tour.save(used, onProgress, signal);
const cache = () => caches.byName.get(cacheNameFor("centro"))!;
const savedPaths = () => [...cache().entries.keys()].map((url) => url.slice(ORIGIN.length)).sort();
const fetchedPaths = () => fetch.mock.calls.map(([url]) => url.slice(ORIGIN.length));

beforeEach(() => {
  publishFirst();
  caches = new FakeCaches();
  isShared = false;
  onProgress = vi.fn<(progress: SaveProgress) => void>();
  fetch = vi.fn(async (url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    const answer = site[url.slice(ORIGIN.length)];
    return answer ? answer() : new Response("", { status: 404 });
  });
  tour = createOfflineTour("centro", {
    origin: ORIGIN,
    caches: caches.asCacheStorage(),
    fetch,
    isShared: async () => isShared,
  });
});

describe("saving a tour", () => {
  it("saves the page, the code, the fonts and the audios, and then it is ready", async () => {
    expect(await tour.check(USED)).toBe("missing");
    expect(caches.byName.size).toBe(0);
    expect(await save()).toBe("ready");
    expect(savedPaths()).toEqual([APP, MAP, FONT, UNO, DOS, PAGE, LIST].sort());
    expect(await tour.check(USED)).toBe("ready");
  });

  it("reports the progress in bytes, from the start to the end", async () => {
    await save();
    expect(onProgress.mock.calls.map(([progress]) => progress)).toEqual(
      [0, 4, 8, 12, 16, 20].map((savedBytes) => ({ savedBytes, totalBytes: 20 })),
    );
  });

  it("asks the server for the current page and list, not the browser cache", async () => {
    await save();
    const modeOf = (path: string) =>
      fetch.mock.calls.find(([url]) => url === ORIGIN + path)?.[1].cache;
    expect(modeOf(PAGE)).toBe("no-cache");
    expect(modeOf(LIST)).toBe("no-cache");
  });

  it("saves the page without headers that would hide it, like Vary", async () => {
    await save();
    expect(cache().entries.get(ORIGIN + PAGE)?.headers.get("Vary")).toBeNull();
  });
});

it("saves a tour whose data takes several blocks, cut in the middle of a path", async () => {
  const audios = Array.from({ length: 200 }, (_, i) => `/audio/centro/${i}-punto.aaaaaaaa.mp3`);
  const page = html(V1, APP, ...audios);
  expect(page.match(/__next_f/g)?.length).toBeGreaterThan(1);
  publish(V1, page, [APP, ...audios]);
  expect(await save({ version: V1, urls: [APP, ...audios] })).toBe("ready");
});

describe("incomplete downloads", () => {
  it.each<{ name: string; answer: () => Response }>([
    { name: "is missing", answer: () => new Response("", { status: 404 }) },
    { name: "comes in part", answer: () => new Response("file", { status: 206 }) },
    { name: "comes cut", answer: () => new Response("fi") },
    {
      name: "breaks",
      answer: () => {
        throw new TypeError("network");
      },
    },
  ])("an audio that $name is not saved, and the tour is not ready", async ({ answer }) => {
    site[DOS] = answer;
    expect(await save()).toBe("failed");
    expect(savedPaths()).not.toContain(DOS);
    expect(await tour.check(USED)).toBe("missing");
  });

  it("retrying only downloads what is missing, and starts from what is saved", async () => {
    const working = site[DOS];
    site[DOS] = () => new Response("", { status: 500 });
    await save();
    site[DOS] = working;
    fetch.mockClear();
    onProgress.mockClear();
    expect(await save()).toBe("ready");
    expect(fetchedPaths().sort()).toEqual([DOS, PAGE, LIST].sort());
    expect(onProgress.mock.calls[0]).toEqual([{ savedBytes: 16, totalBytes: 20 }]);
  });

  it("stops at the first problem", async () => {
    const files = Array.from({ length: 40 }, (_, i) => `/_next/static/chunks/${i}.js`);
    publish(V1, html(V1), files);
    fetch.mockImplementation(async (url) => {
      if (url.includes("/_next/")) throw new TypeError("network");
      return site[url.slice(ORIGIN.length)]();
    });
    expect(await save()).toBe("failed");
    expect(fetchedPaths().length).toBeLessThan(10);
  });

  it("a page of another version than the list is not saved", async () => {
    site[PAGE] = () => new Response(html(V1, APP_NEW));
    expect(await save()).toBe("failed");
    expect(await tour.check(USED)).toBe("missing");
  });

  it("a page with other data than the list is not saved", async () => {
    site[PAGE] = () => new Response(html(V2, APP, UNO, DOS));
    expect(await save()).toBe("failed");
    expect(await tour.check(USED)).toBe("missing");
  });

  it("a page that redirects, like a login, is not saved", async () => {
    site[PAGE] = () => Object.defineProperty(new Response(html(V1, APP)), "redirected", { value: true });
    expect(await save()).toBe("failed");
  });

  it("reports a full device", async () => {
    await caches.open(cacheNameFor("centro"));
    cache().onPut = (url) => {
      if (url.endsWith(DOS)) throw new DOMException("", "QuotaExceededError");
    };
    expect(await save()).toBe("no-space");
    expect(await tour.check(USED)).toBe("missing");
  });

  it("a storage that is forbidden never throws", async () => {
    const forbidden = async () => {
      throw new DOMException("", "SecurityError");
    };
    caches.open = forbidden;
    caches.has = forbidden;
    expect(await tour.check(USED)).toBe("missing");
    expect(await save()).toBe("failed");
  });

  it("is not ready if the browser dropped one file", async () => {
    await save();
    await cache().delete(ORIGIN + MAP);
    expect(await tour.check(USED)).toBe("missing");
  });
});

describe("a new version", () => {
  beforeEach(async () => {
    await save();
    publishSecond();
    fetch.mockClear();
  });

  it("the saved one is stale for a page that uses other files", async () => {
    expect(await tour.check(USED_NEW)).toBe("stale");
  });

  it("downloads what changed and deletes what this tour no longer uses", async () => {
    expect(await save(USED_NEW)).toBe("ready");
    expect(fetchedPaths().sort()).toEqual([APP_NEW, UNO_NEW, PAGE, LIST].sort());
    expect(savedPaths()).toEqual([APP_NEW, MAP, FONT, UNO_NEW, DOS, PAGE, LIST].sort());
  });

  it("does not touch other tours", async () => {
    const other = await caches.open(cacheNameFor("costa"));
    await other.put(ORIGIN + APP, new Response("file"));
    await save(USED_NEW);
    expect([...other.entries.keys()]).toEqual([ORIGIN + APP]);
  });

  it("a page still running the old version keeps its files", async () => {
    expect(await save(USED)).toBe("updated");
    expect(savedPaths()).toEqual(expect.arrayContaining([APP, UNO, APP_NEW, UNO_NEW]));
  });

  it("another open tab keeps its files, which go away once it is closed", async () => {
    isShared = true;
    expect(await save(USED_NEW)).toBe("ready");
    expect(savedPaths()).toEqual(expect.arrayContaining([APP, UNO]));
    isShared = false;
    expect(await tour.check(USED_NEW)).toBe("ready");
    expect(savedPaths()).not.toContain(APP);
    expect(savedPaths()).not.toContain(UNO);
  });

  it("a failed update leaves the saved version whole", async () => {
    delete site[UNO_NEW];
    expect(await save(USED_NEW)).toBe("failed");
    expect(await tour.check(USED)).toBe("ready");
    expect(await cache().entries.get(ORIGIN + PAGE)?.clone().text()).toBe(html(V1, APP, UNO, DOS));
  });

  it.each([PAGE, LIST])("a failure writing %s deletes no file", async (path) => {
    const before = savedPaths();
    cache().onPut = (url) => {
      if (url === ORIGIN + path) throw new DOMException("", "QuotaExceededError");
    };
    expect(await save(USED_NEW)).toBe("no-space");
    await tour.check(USED);
    await tour.check(USED_NEW);
    expect(savedPaths()).toEqual(expect.arrayContaining(before));
  });

  it("deletes nothing after being aborted", async () => {
    const aborter = new AbortController();
    onProgress.mockImplementation(({ savedBytes, totalBytes }) => {
      if (savedBytes === totalBytes) aborter.abort();
    });
    expect(await save(USED_NEW, aborter.signal)).toBe("failed");
    expect(savedPaths()).toEqual(expect.arrayContaining([APP, UNO]));
  });
});

describe("a new version that only changes the data of the tour", () => {
  const open = (version: string): OpenPage => ({ ...USED, version });

  beforeEach(async () => {
    await save();
    publishOnlyData();
    fetch.mockClear();
  });

  it("the saved one is stale for a page with the new data", async () => {
    expect(await tour.check(open(V2))).toBe("stale");
  });

  it("the saved one is ready for the page that was opened from it, without asking the network", async () => {
    fetch.mockRejectedValue(new TypeError("offline"));
    expect(await tour.check(open(V1))).toBe("ready");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("saving again only downloads the page and the list", async () => {
    expect(await save(open(V2))).toBe("ready");
    expect(fetchedPaths().sort()).toEqual([PAGE, LIST].sort());
    expect(await tour.check(open(V2))).toBe("ready");
  });

  it("a page with the old data is told that there is a newer one", async () => {
    expect(await save(open(V1))).toBe("updated");
  });
});
