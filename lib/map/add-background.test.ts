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

const fakeBackground = (hasFailed = false) => ({
  addTo: vi.fn(),
  remove: vi.fn(),
  hasFailed: () => hasFailed,
});
const comeBack = () => networkListeners.forEach((listener) => listener());
const move = () => mapListeners.forEach((listener) => listener());
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const settle = () => wait(0);
const add = (load: () => Promise<ReturnType<typeof fakeBackground>>) =>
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
  const failed = fakeBackground(true);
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
  const load = vi.fn(async () => fakeBackground(true));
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
  const load = vi.fn(async () => fakeBackground(true));
  const stop = add(load);
  await settle();
  expect([mapListeners.size, networkListeners.size]).toEqual([1, 1]);
  comeBack();
  stop();
  await wait(60_000);
  expect(load).toHaveBeenCalledTimes(1);
  expect([mapListeners.size, networkListeners.size]).toEqual([0, 0]);
});
