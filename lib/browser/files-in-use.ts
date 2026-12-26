export interface FilesInUse {
  // Whether another tab has this tour open. When it cannot know, it says yes.
  isShared(): Promise<boolean>;
  release(): void;
}

// Each open tab holds a shared lock. The browser frees it if the tab is closed or crashes.
export function holdFiles(
  slug: string,
  locks: LockManager | undefined = navigator.locks,
): FilesInUse {
  const name = `audioguia:files:${slug}`;
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  const acquired = new Promise<void>((resolve, reject) => {
    if (!locks) return resolve();
    locks
      .request(name, { mode: "shared" }, () => {
        resolve();
        return released;
      })
      .catch(reject);
  });
  acquired.catch(() => {});

  return {
    async isShared() {
      if (!locks) return true;
      try {
        await acquired;
        const { held = [] } = await locks.query();
        return held.filter((lock) => lock.name === name).length !== 1;
      } catch {
        return true;
      }
    },
    release: () => release(),
  };
}
