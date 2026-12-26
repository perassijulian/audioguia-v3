type Key = string | URL | Request;

const urlOf = (key: Key) =>
  typeof key === "string" ? key : key instanceof URL ? key.href : key.url;
const withoutSearch = (url: string) => url.split("?")[0];

export class FakeCache {
  readonly entries = new Map<string, Response>();
  onPut: (url: string) => void = () => {};

  async match(key: Key, options?: CacheQueryOptions) {
    const url = urlOf(key);
    const found = options?.ignoreSearch
      ? [...this.entries].find(([stored]) => withoutSearch(stored) === withoutSearch(url))?.[1]
      : this.entries.get(url);
    return found?.clone();
  }

  async put(key: Key, response: Response) {
    if (response.status === 206) throw new TypeError("Partial response");
    this.onPut(urlOf(key));
    this.entries.set(urlOf(key), response);
  }

  async delete(key: Key) {
    return this.entries.delete(urlOf(key));
  }

  async keys() {
    return [...this.entries.keys()].map((url) => new Request(url));
  }
}

export class FakeCaches {
  readonly byName = new Map<string, FakeCache>();

  async open(name: string) {
    const cache = this.byName.get(name) ?? new FakeCache();
    this.byName.set(name, cache);
    return cache;
  }

  async keys() {
    return [...this.byName.keys()];
  }

  async delete(name: string) {
    return this.byName.delete(name);
  }

  async has(name: string) {
    return this.byName.has(name);
  }

  async match(key: Key, options?: CacheQueryOptions) {
    for (const cache of this.byName.values()) {
      const found = await cache.match(key, options);
      if (found) return found;
    }
    return undefined;
  }

  asCacheStorage() {
    return this as unknown as CacheStorage;
  }
}
