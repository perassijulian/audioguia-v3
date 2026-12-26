import {
  cacheNameFor,
  filePathsIn,
  hasEveryFile,
  livePathFor,
  manifestPathFor,
} from "../offline/files";
import type { OfflineFile, OfflineManifest } from "../offline/files";

const PARALLEL_DOWNLOADS = 4;

export type SavedState = "missing" | "stale" | "ready";
export type SaveResult = "ready" | "updated" | "failed" | "no-space";

export interface SaveProgress {
  savedBytes: number;
  totalBytes: number;
}

// The page that is running, which may be older or newer than the saved one.
export interface OpenPage {
  version: string;
  urls: readonly string[];
}

export interface OfflineTourDeps {
  origin: string;
  caches: CacheStorage;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  // Whether another tab may still need files of an older version.
  isShared: () => Promise<boolean>;
}

export interface OfflineTour {
  check(openPage: OpenPage): Promise<SavedState>;
  save(
    openPage: OpenPage,
    onProgress: (progress: SaveProgress) => void,
    signal: AbortSignal,
  ): Promise<SaveResult>;
}

// Runs a few at a time and stops at the first failure, so a retry never overlaps this attempt.
async function forEachInParallel<T>(items: readonly T[], run: (item: T) => Promise<void>) {
  const queue = [...items];
  const failures: unknown[] = [];
  const takeTurns = async () => {
    while (queue.length > 0 && failures.length === 0) {
      try {
        await run(queue.shift()!);
      } catch (error) {
        failures.push(error);
      }
    }
  };
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, takeTurns));
  if (failures.length > 0) throw failures[0];
}

// Without the headers of the server: `Vary` would make the cache miss.
const copyOf = (body: Blob | string, type: string) =>
  new Response(body, { headers: { "Content-Type": type } });

// The version is written in the page: this ties its data to the list, and not only its files.
const belongTogether = (page: string, manifest: OfflineManifest, origin: string) =>
  page.includes(manifest.version) && hasEveryFile(manifest, filePathsIn(page), origin);

const isRunning = (manifest: OfflineManifest, { version, urls }: OpenPage, origin: string) =>
  manifest.version === version && hasEveryFile(manifest, urls, origin);

export function createOfflineTour(
  slug: string,
  { origin, caches, fetch, isShared }: OfflineTourDeps,
): OfflineTour {
  const cacheName = cacheNameFor(slug);
  const absolute = (path: string) => new URL(path, origin).href;
  const pageUrl = absolute(livePathFor(slug));
  const manifestUrl = absolute(manifestPathFor(slug));

  const download = async (url: string, init: RequestInit): Promise<Response> => {
    const response = await fetch(url, init);
    if (response.status !== 200 || response.redirected) {
      throw new Error(`${url} answered ${response.status}`);
    }
    return response;
  };

  const savedUrls = async (cache: Cache) =>
    new Set((await cache.keys()).map(({ url }) => url));

  // `null` unless the page, its list and every file are there and belong to the same version.
  const readWhole = async (cache: Cache): Promise<OfflineManifest | null> => {
    const [page, list] = await Promise.all([cache.match(pageUrl), cache.match(manifestUrl)]);
    if (!page || !list) return null;
    const manifest = (await list.json()) as OfflineManifest;
    if (!belongTogether(await page.text(), manifest, origin)) return null;
    const saved = await savedUrls(cache);
    return manifest.files.every(({ url }) => saved.has(absolute(url))) ? manifest : null;
  };

  const deleteUnused = async (cache: Cache, { files }: OfflineManifest) => {
    if (await isShared()) return;
    const used = new Set([pageUrl, manifestUrl, ...files.map(({ url }) => absolute(url))]);
    const unused = [...(await savedUrls(cache))].filter((url) => !used.has(url));
    await Promise.all(unused.map((url) => cache.delete(url)));
  };

  const saveFile = async (cache: Cache, { url, bytes }: OfflineFile, signal: AbortSignal) => {
    const response = await download(absolute(url), { signal });
    const body = await response.blob();
    // The host serves the audios as they are in the repo, so their size is known.
    if (url.startsWith("/audio/") && body.size !== bytes) throw new Error(`${url} came cut`);
    await cache.put(absolute(url), copyOf(body, response.headers.get("Content-Type") ?? ""));
  };

  const saveAll: OfflineTour["save"] = async (openPage, onProgress, signal) => {
    const cache = await caches.open(cacheName);
    const current: RequestInit = { cache: "no-cache", signal };
    const [page, list] = await Promise.all([
      download(pageUrl, current).then((response) => response.text()),
      download(manifestUrl, current).then((response) => response.text()),
    ]);
    const manifest = JSON.parse(list) as OfflineManifest;
    if (!belongTogether(page, manifest, origin)) {
      throw new Error("the page and its list are from different versions");
    }

    const saved = await savedUrls(cache);
    const missing = manifest.files.filter(({ url }) => !saved.has(absolute(url)));
    const sizeOf = (files: readonly OfflineFile[]) =>
      files.reduce((total, { bytes }) => total + bytes, 0);
    const totalBytes = sizeOf(manifest.files);
    let savedBytes = totalBytes - sizeOf(missing);
    onProgress({ savedBytes, totalBytes });
    await forEachInParallel(missing, async (file) => {
      await saveFile(cache, file, signal);
      savedBytes += file.bytes;
      onProgress({ savedBytes, totalBytes });
    });
    signal.throwIfAborted();

    // Last, once their files are there: until here, the version saved before is still whole.
    await cache.put(pageUrl, copyOf(page, "text/html; charset=utf-8"));
    await cache.put(manifestUrl, copyOf(list, "application/json"));
    if ((await readWhole(cache)) === null) return "failed";
    // This page runs another version: it still needs the files that would be deleted.
    if (!isRunning(manifest, openPage, origin)) return "updated";
    await deleteUnused(cache, manifest);
    return "ready";
  };

  return {
    async check(openPage) {
      try {
        if (!(await caches.has(cacheName))) return "missing";
        const cache = await caches.open(cacheName);
        const manifest = await readWhole(cache);
        if (manifest === null) return "missing";
        if (!isRunning(manifest, openPage, origin)) return "stale";
        await deleteUnused(cache, manifest);
        return "ready";
      } catch {
        return "missing";
      }
    },
    async save(openPage, onProgress, signal) {
      try {
        return await saveAll(openPage, onProgress, signal);
      } catch (error) {
        const isFull = error instanceof Error && error.name === "QuotaExceededError";
        return isFull ? "no-space" : "failed";
      }
    },
  };
}
