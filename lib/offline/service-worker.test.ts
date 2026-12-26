import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TAKE_CONTROL } from "./messages";
import { FakeCaches } from "./fake-caches";
import { cacheNameFor } from "./files";

const ORIGIN = "https://guia.test";
const AUDIO = `${ORIGIN}/audio/centro/01-uno.aaaaaaaa.mp3`;

class FakeScope extends EventTarget {
  location = { origin: ORIGIN };
  caches = new FakeCaches();
  fetch = vi.fn(async () => new Response("network"));
  clients = { claim: vi.fn(async () => {}) };
  skipWaiting = vi.fn(async () => {});

  send(type: string, extra: object = {}) {
    const event = Object.assign(new Event(type), {
      waitUntil: vi.fn(),
      respondWith: vi.fn<(response: Promise<Response>) => void>(),
      ...extra,
    });
    this.dispatchEvent(event);
    return event;
  }
}

let scope: FakeScope;

beforeEach(async () => {
  scope = new FakeScope();
  vi.stubGlobal("self", scope);
  vi.resetModules();
  await import("./service-worker");
});

afterEach(() => vi.unstubAllGlobals());

it("a new worker replaces the old one without waiting for the tabs to close", () => {
  scope.send("install");
  expect(scope.skipWaiting).toHaveBeenCalled();
  scope.send("activate");
  expect(scope.clients.claim).toHaveBeenCalledTimes(1);
});

it("takes control when a page asks", () => {
  scope.send("message", { data: "other" });
  expect(scope.clients.claim).not.toHaveBeenCalled();
  scope.send("message", { data: TAKE_CONTROL });
  expect(scope.clients.claim).toHaveBeenCalledTimes(1);
});

it("answers a saved audio", async () => {
  await (await scope.caches.open(cacheNameFor("centro"))).put(AUDIO, new Response("0123"));
  const request = { url: AUDIO, method: "GET", headers: new Headers({ Range: "bytes=0-1" }) };
  const { respondWith } = scope.send("fetch", { request });
  expect((await respondWith.mock.calls[0][0]).status).toBe(206);
});

it("does not answer for a map tile", () => {
  const request = { url: "https://tile.openstreetmap.org/1/1/1.png", method: "GET" };
  expect(scope.send("fetch", { request }).respondWith).not.toHaveBeenCalled();
});
