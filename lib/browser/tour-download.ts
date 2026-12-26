import type { OfflineTour, SavedState, SaveProgress, SaveResult } from "./offline-tour";

export type OfflineStatus =
  | { type: "checking" | "unsupported" }
  | { type: SavedState | SaveResult }
  | ({ type: "downloading" } & SaveProgress);

export interface TourDownloadDeps {
  isSupported: () => boolean;
  tour: OfflineTour;
  register: () => Promise<unknown>;
  connect: () => Promise<boolean>;
  getUsedUrls: () => string[];
  onStatus: (status: OfflineStatus) => void;
  signal: AbortSignal;
}

// "ready" takes both: everything saved, and a worker that answers with it.
export function createTourDownload({
  isSupported,
  tour,
  register,
  connect,
  getUsedUrls,
  onStatus,
  signal,
}: TourDownloadDeps) {
  let isDownloading = false;

  const report = (status: OfflineStatus) => {
    if (!signal.aborted) onStatus(status);
  };

  const download = async (): Promise<OfflineStatus> => {
    try {
      await register();
    } catch (error) {
      // A TypeError is the worker that could not be downloaded; the rest, a browser that forbids it.
      return { type: error instanceof TypeError ? "failed" : "unsupported" };
    }
    if (!(await connect())) return { type: "failed" };
    const type = await tour.save(
      getUsedUrls(),
      (progress) => report({ type: "downloading", ...progress }),
      signal,
    );
    return { type };
  };

  return {
    async check() {
      if (!isSupported()) return report({ type: "unsupported" });
      const saved = await tour.check(getUsedUrls());
      const isUsable = saved !== "ready" || (await connect());
      report({ type: isUsable ? saved : "missing" });
    },
    async start() {
      if (!isSupported()) return report({ type: "unsupported" });
      if (isDownloading) return;
      isDownloading = true;
      report({ type: "downloading", savedBytes: 0, totalBytes: 0 });
      report(await download());
      isDownloading = false;
    },
  };
}
