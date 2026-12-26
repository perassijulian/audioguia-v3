import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeCaches } from "./fake-caches";
import { cacheNameFor } from "./files";
import { createResponder } from "./responder";

const ORIGIN = "https://guia.test";
const PAGE = `${ORIGIN}/recorridos/centro/en-vivo`;
const AUDIO = `${ORIGIN}/audio/centro/01-uno.aaaaaaaa.mp3`;
const CHUNK = `${ORIGIN}/_next/static/chunks/a.js`;

interface FakeRequest {
  method?: string;
  mode?: RequestMode;
  range?: string;
}

const request = (url: string, { method = "GET", mode = "no-cors", range }: FakeRequest = {}) =>
  ({ url, method, mode, headers: new Headers(range ? { Range: range } : {}) }) as Request;

const openPage = () => request(PAGE, { mode: "navigate" });

let caches: FakeCaches;
let fetch: ReturnType<typeof vi.fn<(request: Request) => Promise<Response>>>;
let respond: ReturnType<typeof createResponder>;

const store = async (url: string, body: string) =>
  (await caches.open(cacheNameFor("centro"))).put(url, new Response(body));

beforeEach(() => {
  caches = new FakeCaches();
  fetch = vi.fn(async (_request: Request) => new Response("network"));
  respond = createResponder({ origin: ORIGIN, caches: caches.asCacheStorage(), fetch });
});

afterEach(() => vi.useRealTimers());

describe("what it leaves to the browser", () => {
  it.each([
    { name: "a map tile", req: request("https://tile.openstreetmap.org/16/1/2.png") },
    { name: "an audio of another site", req: request("https://otro.test/audio/centro/x.mp3") },
    { name: "a post", req: request(CHUNK, { method: "POST" }) },
    { name: "the home", req: request(`${ORIGIN}/`, { mode: "navigate" }) },
    { name: "the tour page", req: request(`${ORIGIN}/recorridos/centro`, { mode: "navigate" }) },
    { name: "data of the home", req: request(`${ORIGIN}/?_rsc=1`, { mode: "cors" }) },
    {
      name: "data of the tour page",
      req: request(`${ORIGIN}/recorridos/centro?_rsc=1`, { mode: "cors" }),
    },
    { name: "data of the live page", req: request(`${PAGE}?_rsc=1`, { mode: "cors" }) },
    { name: "an optimized image", req: request(`${ORIGIN}/_next/image?url=x&w=1`) },
    {
      name: "the file list",
      req: request(`${ORIGIN}/recorridos/centro/archivos.json`, { mode: "cors" }),
    },
    { name: "the worker itself", req: request(`${ORIGIN}/_next/static/service-worker/a.js`) },
  ])("$name", ({ req }) => {
    expect(respond(req)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("files", () => {
  it("answers a saved file without the network, whatever its query", async () => {
    await store(CHUNK, "saved");
    const response = await respond(request(`${CHUNK}?dpl=dpl_1`));
    expect(await response?.text()).toBe("saved");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers ranges of a saved audio with 206", async () => {
    await store(AUDIO, "0123456789");
    const response = await respond(request(AUDIO, { range: "bytes=0-1" }));
    expect(response?.status).toBe(206);
    expect(response?.headers.get("Content-Range")).toBe("bytes 0-1/10");
    expect(await response?.text()).toBe("01");
  });

  it("streams an audio that is not saved, with the same request, and does not save it", async () => {
    const req = request(AUDIO, { range: "bytes=0-1" });
    expect(await (await respond(req))?.text()).toBe("network");
    expect(fetch).toHaveBeenCalledExactlyOnceWith(req);
    expect(caches.byName.size).toBe(0);
  });

  it("streams when the saved files cannot be read", async () => {
    caches.match = async () => {
      throw new DOMException("", "SecurityError");
    };
    expect(await (await respond(request(AUDIO)))?.text()).toBe("network");
  });
});

describe("the live page", () => {
  it("prefers the network", async () => {
    await store(PAGE, "saved");
    expect(await (await respond(openPage()))?.text()).toBe("network");
  });

  it("opens the saved one without a connection, whatever its query", async () => {
    await store(PAGE, "saved");
    fetch.mockRejectedValue(new TypeError("offline"));
    const response = await respond(request(`${PAGE}?ref=qr`, { mode: "navigate" }));
    expect(await response?.text()).toBe("saved");
  });

  it("opens the saved one when the server is broken", async () => {
    await store(PAGE, "saved");
    fetch.mockResolvedValue(new Response("broken", { status: 503 }));
    expect(await (await respond(openPage()))?.text()).toBe("saved");
  });

  it("shows the server error when nothing is saved", async () => {
    fetch.mockResolvedValue(new Response("broken", { status: 503 }));
    expect((await respond(openPage()))?.status).toBe(503);
  });

  it("a tour that is gone is gone, even if it was saved", async () => {
    await store(PAGE, "saved");
    fetch.mockResolvedValue(new Response("gone", { status: 404 }));
    expect((await respond(openPage()))?.status).toBe(404);
  });

  it("fails like the network when offline and nothing is saved", async () => {
    fetch.mockRejectedValue(new TypeError("offline"));
    expect((await respond(openPage()))?.type).toBe("error");
  });

  it("opens the saved one when the network takes too long", async () => {
    vi.useFakeTimers();
    await store(PAGE, "saved");
    fetch.mockReturnValue(new Promise(() => {}));
    const response = respond(openPage());
    await vi.advanceTimersByTimeAsync(5000);
    expect(await (await response)?.text()).toBe("saved");
  });

  it("keeps waiting for a slow network when nothing is saved", async () => {
    vi.useFakeTimers();
    fetch.mockReturnValue(
      new Promise((resolve) => setTimeout(() => resolve(new Response("late")), 20000)),
    );
    const response = respond(openPage());
    await vi.advanceTimersByTimeAsync(20000);
    expect(await (await response)?.text()).toBe("late");
  });
});
