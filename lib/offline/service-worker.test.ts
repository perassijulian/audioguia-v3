import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAKE_CONTROL } from "./messages";
import { FakeCaches } from "./fake-caches";
import { cacheNameFor } from "./files";

const ORIGIN = "https://guia.test";
const AUDIO = `${ORIGIN}/audio/centro/01-uno.aaaaaaaa.mp3`;

class FakeScope extends EventTarget {
  location = { origin: ORIGIN };
  caches = new FakeCaches();
  fetch = vi.fn(async () => new Response("network"));
  registration = { unregister: vi.fn(async () => true) };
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

async function load() {
  scope = new FakeScope();
  vi.stubGlobal("self", scope);
  vi.resetModules();
  await import("./service-worker");
}

beforeEach(load);

afterEach(() => {
  vi.doUnmock("./switch");
  vi.unstubAllGlobals();
});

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
  const request = { url: "https://tiles.openfreemap.org/planet/1/1/1/1.pbf", method: "GET" };
  expect(scope.send("fetch", { request }).respondWith).not.toHaveBeenCalled();
});

describe("with the offline mode turned off", () => {
  beforeEach(async () => {
    vi.doMock("./switch", () => ({ IS_OFFLINE_ENABLED: false }));
    await load();
  });

  it("replaces the old worker, deletes the saved tours and unregisters itself", async () => {
    await scope.caches.open(cacheNameFor("centro"));
    await scope.caches.open(cacheNameFor("costa"));
    await scope.caches.open("other-app");
    scope.send("install");
    expect(scope.skipWaiting).toHaveBeenCalled();
    await scope.send("activate").waitUntil.mock.calls[0][0];
    expect([...scope.caches.byName.keys()]).toEqual(["other-app"]);
    expect(scope.registration.unregister).toHaveBeenCalledTimes(1);
  });

  it.each<{ name: string; breakIt: (caches: FakeCaches) => void; left: string[] }>([
    {
      name: "one cache cannot be deleted",
      breakIt: (caches) => {
        const remove = caches.delete.bind(caches);
        caches.delete = async (name) => {
          if (name === cacheNameFor("centro")) throw new DOMException("", "UnknownError");
          return remove(name);
        };
      },
      left: [cacheNameFor("centro")],
    },
    {
      name: "the caches cannot be read",
      breakIt: (caches) => {
        caches.keys = async () => {
          throw new DOMException("", "SecurityError");
        };
      },
      left: [cacheNameFor("centro"), cacheNameFor("costa")],
    },
  ])("unregisters itself even if $name", async ({ breakIt, left }) => {
    await scope.caches.open(cacheNameFor("centro"));
    await scope.caches.open(cacheNameFor("costa"));
    breakIt(scope.caches);
    await Promise.allSettled([scope.send("activate").waitUntil.mock.calls[0][0]]);
    expect(scope.registration.unregister).toHaveBeenCalledTimes(1);
    expect([...scope.caches.byName.keys()]).toEqual(left);
  });

  it("answers nothing, not even a saved audio", async () => {
    await (await scope.caches.open(cacheNameFor("centro"))).put(AUDIO, new Response("0123"));
    const request = { url: AUDIO, method: "GET", headers: new Headers() };
    expect(scope.send("fetch", { request }).respondWith).not.toHaveBeenCalled();
  });
});
