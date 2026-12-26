import { isFilePath, isLivePath } from "./files";
import { rangeResponse } from "./range";

const NETWORK_TIMEOUT_MS = 5000;

export interface ResponderDeps {
  origin: string;
  caches: Pick<CacheStorage, "match">;
  fetch: (request: Request) => Promise<Response>;
}

// What the service worker answers. `null` leaves the request to the browser.
export function createResponder({ origin, caches, fetch }: ResponderDeps) {
  // The names of the files have a hash of their content: the same path is the same content in any
  // version, also for an audio that was generated again from the same script.
  const findSaved = async (url: string): Promise<Response | undefined> => {
    if (url.includes("/_next/static/")) return undefined;
    try {
      return await caches.match(url, { ignoreSearch: true });
    } catch {
      return undefined;
    }
  };

  const answerFile = async (request: Request): Promise<Response> => {
    const saved = await findSaved(request.url);
    return saved ? rangeResponse(request.headers.get("Range"), saved) : fetch(request);
  };

  const answerPage = async (request: Request): Promise<Response> => {
    const network = fetch(request).catch(() => null);
    const timeout = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS),
    );
    const fresh = await Promise.race([network, timeout]);
    if (fresh !== null && fresh.status < 500) return fresh;
    return (await findSaved(request.url)) ?? (await network) ?? Response.error();
  };

  return (request: Request): Promise<Response> | null => {
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== origin) return null;
    if (isFilePath(url.pathname)) return answerFile(request);
    if (request.mode === "navigate" && isLivePath(url.pathname)) return answerPage(request);
    return null;
  };
}
