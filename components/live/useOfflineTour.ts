import { useEffect, useRef, useState } from "react";
import { holdFiles } from "@/lib/browser/files-in-use";
import { createOfflineTour } from "@/lib/browser/offline-tour";
import { connectWorker, registerWorker, removeAppWorkers } from "@/lib/browser/offline-worker";
import { createTourDownload } from "@/lib/browser/tour-download";
import type { OfflineStatus } from "@/lib/browser/tour-download";
import { IS_OFFLINE_ENABLED } from "@/lib/offline/switch";

const canSaveTours = () =>
  IS_OFFLINE_ENABLED &&
  process.env.NODE_ENV === "production" &&
  "serviceWorker" in navigator &&
  "caches" in window;

const getLoadedUrls = () => [
  ...Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]"), ({ src }) => src),
  ...Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
    ({ href }) => href,
  ),
];

// Lives as long as the live page, not only during the preparation: the download goes on after
// starting, and the files stay in use for the whole walk.
export function useOfflineTour(
  slug: string,
  version: string,
  points: readonly { audioSrc: string | null }[],
) {
  const [status, setStatus] = useState<OfflineStatus>({ type: "checking" });
  const downloadRef = useRef<ReturnType<typeof createTourDownload> | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && "serviceWorker" in navigator) {
      void removeAppWorkers();
    }
  }, []);

  useEffect(() => {
    const closing = new AbortController();
    const files = holdFiles(slug);

    const download = createTourDownload({
      isSupported: canSaveTours,
      tour: createOfflineTour(slug, {
        origin: window.location.origin,
        caches: window.caches,
        fetch: (url, init) => window.fetch(url, init),
        isShared: files.isShared,
      }),
      register: registerWorker,
      connect: () => connectWorker(),
      getOpenPage: () => ({
        version,
        urls: [...getLoadedUrls(), ...points.flatMap(({ audioSrc }) => audioSrc ?? [])],
      }),
      persist: async () => navigator.storage?.persist?.(),
      onStatus: setStatus,
      signal: closing.signal,
    });
    downloadRef.current = download;
    void download.check();

    return () => {
      closing.abort();
      files.release();
      downloadRef.current = null;
    };
  }, [slug, version, points]);

  return { status, download: () => void downloadRef.current?.start() };
}
