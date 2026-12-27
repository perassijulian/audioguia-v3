import { beforeEach, expect, it, vi } from "vitest";
import { watchDrawing } from "./watch-drawing";

type Listener = (event: object) => void;

const tile = (x: number) => ({ tileID: { canonical: { x, y: 5, z: 14 } } });
const id = (x: number) => ({ x, y: 5, z: 14 });
const error = new Error("AJAXError");

const listeners = new Map<string, Listener>();
const drawing = {
  on: (type: string, listener: Listener) => listeners.set(type, listener),
  refreshTiles: vi.fn(),
  triggerRepaint: vi.fn(),
};
const send = (type: string, event = {}) => listeners.get(type)?.(event);
const onSettled = vi.fn();
let container: { style: { visibility: string } };
let watched: ReturnType<typeof watchDrawing>;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  listeners.clear();
  container = { style: { visibility: "" } };
  watched = watchDrawing(drawing, "streets", container, onSettled);
});

const drawOne = () => {
  send("sourcedataloading");
  send("sourcedata", { tile: tile(1) });
  send("idle");
};

it("stays hidden until something of the map arrives", () => {
  expect(container.style.visibility).toBe("hidden");
  send("sourcedata");
  expect(container.style.visibility, "the index of the tiles draws nothing").toBe("hidden");
  expect(watched.state()).toBe("pending");
});

it("is seen when the first tile arrives, and ends when all of them did", () => {
  send("sourcedata", { tile: tile(1) });
  expect(container.style.visibility).toBe("");
  expect(watched.state()).toBe("pending");
  send("idle");
  expect(watched.state()).toBe("done");
  expect(onSettled).toHaveBeenCalledOnce();
});

it("fails when the server does not answer, stays hidden and has nothing to repair", () => {
  send("error", { error });
  expect(watched.state()).toBe("failed");
  expect(onSettled).toHaveBeenCalledOnce();
  expect(container.style.visibility).toBe("hidden");
  expect(console.error).toHaveBeenCalledWith(error);
  expect(watched.repair()).toBe(false);
});

it("asks again only for the tiles that failed, without hiding the rest", () => {
  drawOne();
  send("sourcedataloading");
  send("error", { error, tile: tile(2) });
  expect(watched.state(), "others may be on their way").toBe("pending");
  send("idle");
  expect(watched.state()).toBe("failed");

  expect(watched.repair()).toBe(true);
  expect(drawing.refreshTiles).toHaveBeenCalledExactlyOnceWith("streets", [id(2)]);
  expect(watched.state()).toBe("pending");
  expect(container.style.visibility).toBe("");

  send("sourcedata", { tile: tile(2) });
  send("idle");
  expect(watched.state()).toBe("done");
});

it("fails again when the repair fails", () => {
  drawOne();
  send("error", { error, tile: tile(2) });
  send("idle");
  watched.repair();
  send("error", { error, tile: tile(2) });
  send("idle");
  expect(watched.state()).toBe("failed");
  expect(container.style.visibility).toBe("");
});

it("ends when a failed tile arrives by itself", () => {
  drawOne();
  send("error", { error, tile: tile(2) });
  send("sourcedata", { tile: tile(2) });
  send("idle");
  expect(watched.state()).toBe("done");
});

it("hides again when the graphics are lost, until a tile arrives", () => {
  drawOne();
  send("webglcontextlost");
  expect(container.style.visibility).toBe("hidden");
  expect(watched.state(), "they may never come back").toBe("failed");
  expect(watched.repair()).toBe(false);

  send("webglcontextrestored");
  expect(watched.state()).toBe("pending");
  expect(container.style.visibility).toBe("hidden");
  drawOne();
  expect(container.style.visibility).toBe("");
  expect(watched.state()).toBe("done");
});

it("fails when nothing answers after the graphics come back", () => {
  drawOne();
  send("webglcontextlost");
  send("webglcontextrestored");
  send("error", { error });
  expect(watched.state()).toBe("failed");
  expect(watched.repair()).toBe(false);
  expect(container.style.visibility).toBe("hidden");
});
