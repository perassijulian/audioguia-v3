import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { addWhenLoaded } from "./add-when-loaded";

const map = { name: "map" };
const fakeLayer = () => ({ addTo: vi.fn(), remove: vi.fn() });
const settle = () => new Promise((resolve) => setTimeout(resolve));

beforeEach(() => void vi.spyOn(console, "warn").mockImplementation(() => {}));
afterEach(() => void vi.restoreAllMocks());

it("adds the layer when it loads, and removes it once at the end", async () => {
  const layer = fakeLayer();
  const remove = addWhenLoaded(map, async () => layer);
  expect(layer.addTo).not.toHaveBeenCalled();
  await settle();
  expect(layer.addTo).toHaveBeenCalledExactlyOnceWith(map);
  expect(layer.remove).not.toHaveBeenCalled();
  remove();
  expect(layer.remove).toHaveBeenCalledOnce();
});

it("never adds a layer that loads after the map was removed", async () => {
  const layer = fakeLayer();
  addWhenLoaded(map, async () => layer)();
  await settle();
  expect(layer.addTo).not.toHaveBeenCalled();
});

it("goes on without the layer when its code does not load", async () => {
  const error = new Error("ChunkLoadError");
  const remove = addWhenLoaded(map, () => Promise.reject(error));
  await settle();
  expect(console.warn).toHaveBeenCalledWith(expect.any(String), error);
  expect(remove).not.toThrow();
});

it("goes on without the layer when the browser cannot draw it", async () => {
  const layer = fakeLayer();
  layer.addTo.mockImplementation(() => {
    throw new Error("no WebGL");
  });
  const remove = addWhenLoaded(map, async () => layer);
  await settle();
  expect(console.warn).toHaveBeenCalledOnce();
  expect(remove).not.toThrow();
  expect(layer.remove).not.toHaveBeenCalled();
});
