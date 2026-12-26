export interface ProgressStorage {
  read(): string | null;
  write(raw: string): void;
  clear(): void;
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
): ProgressStorage {
  const key = `audioguia:progress:v1:${slug}`;
  return {
    read: () => attempt(() => getStorage().getItem(key), null),
    write: (raw) => attempt(() => getStorage().setItem(key, raw), undefined),
    clear: () => attempt(() => getStorage().removeItem(key), undefined),
  };
}
