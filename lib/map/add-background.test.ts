import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addBackground } from "./add-background";

type Listener = () => void;

const mapListeners = new Set<Listener>();
const networkListeners = new Set<Listener>();
const map = {
  on: (_type: "moveend", listener: Listener) => mapListeners.add(listener),
  off: (_type: "moveend", listener: Listener) => mapListeners.delete(listener),
};
const network = {
  addEventListener: (_type: "online", listener: Listener) => networkListeners.add(listener),
  removeEventListener: (_type: "online", listener: Listener) => networkListeners.delete(listener),
};

type State = "pending" | "failed" | "done";

const fakeBackground = (state: State = "done", canRepair = false) => ({
  addTo: vi.fn(),
  remove: vi.fn(),
  state: vi.fn(() => state),
  repair: vi.fn(() => canRepair),
});
const comeBack = () => networkListeners.forEach((listener) => listener());
const move = () => mapListeners.forEach((listener) => listener());
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const settle = () => wait(0);
const add = (load: (onSettled: () => void) => Promise<ReturnType<typeof fakeBackground>>) =>
  addBackground(map, load, network);

const TRIGGERS: [string, () => void][] = [
  ["the connection comes back", comeBack],
  ["the map moves", move],
];

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  mapListeners.clear();
  networkListeners.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("adds the background when it loads, and removes it at the end", async () => {
  const background = fakeBackground();
  const stop = add(async () => background);
  expect(background.addTo).not.toHaveBeenCalled();
  await settle();
  expect(background.addTo).toHaveBeenCalledExactlyOnceWith(map);
  expect(background.remove).not.toHaveBeenCalled();
  stop();
  expect(background.remove).toHaveBeenCalledOnce();
});

it("never adds one that loads after the map was removed", async () => {
  const background = fakeBackground();
  add(async () => background)();
  await settle();
  expect(background.addTo).not.toHaveBeenCalled();
});

it.each(TRIGGERS)("loads the code again when %s", async (_name, trigger) => {
  const background = fakeBackground();
  const load = vi.fn(async () => background).mockRejectedValueOnce(new Error("ChunkLoadError"));
  add(load);
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  trigger();
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  expect(background.addTo).toHaveBeenCalledOnce();
});

it.each(TRIGGERS)("replaces the one that got no answer when %s", async (_name, trigger) => {
  const failed = fakeBackground("failed");
  const good = fakeBackground();
  let failedRemovals = 0;
  good.addTo.mockImplementation(() => (failedRemovals = failed.remove.mock.calls.length));
  add(vi.fn(async () => good).mockResolvedValueOnce(failed));
  await wait(60_000);
  expect(failed.remove).not.toHaveBeenCalled();
  trigger();
  await settle();
  expect(good.addTo).toHaveBeenCalledOnce();
  expect(failedRemovals, "never two at once").toBe(1);
});

it("does not ask in bursts, and does not forget the last request", async () => {
  const load = vi.fn(async () => fakeBackground("failed"));
  add(load);
  await settle();
  comeBack();
  for (let count = 0; count < 20; count++) move();
  await wait(4_900);
  expect(load).toHaveBeenCalledTimes(1);
  await wait(100);
  expect(load).toHaveBeenCalledTimes(2);
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(2);
});

it.each(TRIGGERS)("repairs the one that is seen, without replacing it, when %s", async (_name, trigger) => {
  const background = fakeBackground("failed", true);
  const load = vi.fn(async () => background);
  add(load);
  await wait(60_000);
  expect(background.repair).not.toHaveBeenCalled();
  trigger();
  trigger();
  await settle();
  expect(background.repair).toHaveBeenCalledOnce();
  trigger();
  await wait(4_900);
  expect(background.repair, "not in bursts").toHaveBeenCalledOnce();
  await wait(100);
  expect(background.repair).toHaveBeenCalledTimes(2);
  await wait(60_000);
  expect(background.repair, "not by itself").toHaveBeenCalledTimes(2);
  expect(load).toHaveBeenCalledOnce();
  expect(background.remove).not.toHaveBeenCalled();
});

it.each(TRIGGERS)("remembers that %s while the code loads", async (_name, trigger) => {
  let fail = (_error: Error) => {};
  const load = vi
    .fn(async () => fakeBackground())
    .mockImplementationOnce(() => new Promise((_resolve, reject) => (fail = reject)));
  add(load);
  await wait(60_000);
  trigger();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  fail(new Error("ChunkLoadError"));
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

it.each(TRIGGERS)("remembers that %s while the server does not answer", async (_name, trigger) => {
  const background = fakeBackground("pending");
  let settled = () => {};
  const load = vi.fn(async (onSettled: () => void) => {
    settled = onSettled;
    return background;
  });
  add(load);
  await settle();
  trigger();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  background.state.mockReturnValue("failed");
  settled();
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
  settled();
  await wait(60_000);
  expect(load, "only once for each request").toHaveBeenCalledTimes(2);
});

it("forgets the request when what was pending ends well", async () => {
  const background = fakeBackground("pending");
  let settled = () => {};
  const load = vi.fn(async (onSettled: () => void) => {
    settled = onSettled;
    return background;
  });
  add(load);
  await settle();
  comeBack();
  await wait(60_000);
  background.state.mockReturnValue("done");
  settled();
  await wait(60_000);
  background.state.mockReturnValue("failed");
  settled();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  expect(background.repair).not.toHaveBeenCalled();
});

it("does not ask again while it waits for the code", async () => {
  const load = vi.fn(() => new Promise<never>(() => {}));
  add(load);
  await wait(60_000);
  move();
  await settle();
  expect(load).toHaveBeenCalledTimes(1);
});

it("leaves alone the one that works", async () => {
  const background = fakeBackground();
  const load = vi.fn(async () => background);
  add(load);
  await wait(60_000);
  comeBack();
  move();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  expect(background.remove).not.toHaveBeenCalled();
});

it("does not try again when the browser cannot draw it", async () => {
  const background = fakeBackground();
  background.addTo.mockImplementation(() => {
    throw new Error("no WebGL");
  });
  const load = vi.fn(async () => background);
  const stop = add(load);
  await wait(60_000);
  comeBack();
  move();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  expect(console.warn).toHaveBeenCalledOnce();
  expect([mapListeners.size, networkListeners.size]).toEqual([0, 0]);
  expect(stop).not.toThrow();
});

it("warns once, however many times it fails", async () => {
  const load = vi.fn(() => Promise.reject(new Error("ChunkLoadError")));
  add(load);
  await wait(60_000);
  move();
  await wait(60_000);
  move();
  await settle();
  expect(load).toHaveBeenCalledTimes(3);
  expect(console.warn).toHaveBeenCalledOnce();
});

it("leaves no listeners and no pending retry at the end", async () => {
  const load = vi.fn(async () => fakeBackground("failed"));
  const stop = add(load);
  await settle();
  expect([mapListeners.size, networkListeners.size]).toEqual([1, 1]);
  comeBack();
  stop();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  expect([mapListeners.size, networkListeners.size]).toEqual([0, 0]);
});
