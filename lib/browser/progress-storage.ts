export interface ProgressStorage {
  read(): string | null;
  write(raw: string): void;
  clear(): void;
  // Only changes made by other tabs: the browser does not report the ones made here.
  subscribe(listener: () => void): () => void;
}

// Private modes and blocked site data can make any of these calls throw, even reading the
// `localStorage` property. The tour goes on without saving.
function attempt<T>(run: () => T, fallback: T): T {
  try {
    return run();
  } catch {
    return fallback;
  }
}

export function createProgressStorage(
  slug: string,
  getStorage: () => Storage = () => window.localStorage,
  getEventTarget: () => EventTarget = () => window,
): ProgressStorage {
  const key = `audioguia:progress:v1:${slug}`;
  return {
    read: () => attempt(() => getStorage().getItem(key), null),
    write: (raw) => attempt(() => getStorage().setItem(key, raw), undefined),
    clear: () => attempt(() => getStorage().removeItem(key), undefined),
    subscribe(listener) {
      const target = getEventTarget();
      const onStorage = (event: Event) => {
        const changedKey = (event as StorageEvent).key;
        // Clearing the whole storage reports no key.
        if (changedKey === key || changedKey === null) listener();
      };
      target.addEventListener("storage", onStorage);
      return () => target.removeEventListener("storage", onStorage);
    },
  };
}
