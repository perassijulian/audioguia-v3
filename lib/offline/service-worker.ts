import { TAKE_CONTROL } from "./messages";
import { createResponder } from "./responder";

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

const respond = createResponder({
  origin: worker.location.origin,
  caches: worker.caches,
  fetch: (request) => worker.fetch(request),
});

// It keeps nothing between requests, so replacing it in the middle of a walk changes nothing.
worker.addEventListener("install", () => void worker.skipWaiting());
worker.addEventListener("activate", (event) => event.waitUntil(worker.clients.claim()));
worker.addEventListener("message", (event) => {
  if (event.data === TAKE_CONTROL) event.waitUntil(worker.clients.claim());
});
worker.addEventListener("fetch", (event) => {
  const response = respond(event.request);
  if (response !== null) event.respondWith(response);
});
