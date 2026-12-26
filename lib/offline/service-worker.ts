import { CACHE_PREFIX } from "./files";
import { TAKE_CONTROL } from "./messages";
import { createResponder } from "./responder";
import { IS_OFFLINE_ENABLED } from "./switch";

// The project is typed for the page, and TypeScript cannot mix those types with the worker ones.
interface WorkerEvent extends Event {
  waitUntil(work: Promise<unknown>): void;
}

interface WorkerFetchEvent extends WorkerEvent {
  request: Request;
  respondWith(response: Promise<Response>): void;
}

interface WorkerScope {
  location: { origin: string };
  caches: CacheStorage;
  clients: { claim(): Promise<void> };
  registration: { unregister(): Promise<boolean> };
  fetch(request: Request): Promise<Response>;
  skipWaiting(): Promise<void>;
  addEventListener(type: "install" | "activate", listener: (event: WorkerEvent) => void): void;
  addEventListener(
    type: "message",
    listener: (event: WorkerEvent & { data: unknown }) => void,
  ): void;
  addEventListener(type: "fetch", listener: (event: WorkerFetchEvent) => void): void;
}

const worker = self as unknown as WorkerScope;

function serveSavedTours() {
  const respond = createResponder({
    origin: worker.location.origin,
    caches: worker.caches,
    fetch: (request) => worker.fetch(request),
  });

  worker.addEventListener("activate", (event) => event.waitUntil(worker.clients.claim()));
  worker.addEventListener("message", (event) => {
    if (event.data === TAKE_CONTROL) event.waitUntil(worker.clients.claim());
  });
  worker.addEventListener("fetch", (event) => {
    const response = respond(event.request);
    if (response !== null) event.respondWith(response);
  });
}

async function removeSavedTours() {
  try {
    const names = await worker.caches.keys();
    const own = names.filter((name) => name.startsWith(CACHE_PREFIX));
    await Promise.allSettled(own.map((name) => worker.caches.delete(name)));
  } finally {
    // A file that stays behind takes up space; a worker that stays behind keeps answering.
    await worker.registration.unregister();
  }
}

// It keeps nothing between requests, so replacing it in the middle of a walk changes nothing.
worker.addEventListener("install", () => void worker.skipWaiting());
if (IS_OFFLINE_ENABLED) serveSavedTours();
else worker.addEventListener("activate", (event) => event.waitUntil(removeSavedTours()));
