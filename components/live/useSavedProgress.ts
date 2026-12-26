import { useState, useSyncExternalStore } from "react";
import { createProgressStorage } from "@/lib/browser/progress-storage";
import { parseProgress, serializeProgress } from "@/lib/session/progress";
import type { PointId } from "@/lib/tour-engine";

const subscribeToNothing = () => () => {};
const getNotReadYet = () => undefined;

export function useSavedProgress(slug: string, pointIds: readonly PointId[]) {
  const [storage] = useState(() => createProgressStorage(slug));
  // The page is static: the server and the hydration do not know the progress, only the browser.
  const raw = useSyncExternalStore<string | null | undefined>(
    subscribeToNothing,
    storage.read,
    getNotReadYet,
  );

  return {
    isRead: raw !== undefined,
    heardIds: parseProgress(raw ?? null, pointIds),
    save: (heardIds: readonly PointId[]) => storage.write(serializeProgress(heardIds)),
    clear: storage.clear,
  };
}
