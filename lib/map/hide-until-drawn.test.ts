import { beforeEach, expect, it, vi } from "vitest";
import { hideUntilDrawn } from "./hide-until-drawn";

type Listener = (event: { tile?: unknown; error?: unknown }) => void;

const listeners = new Map<string, Listener>();
const drawing = { on: (type: string, listener: Listener) => listeners.set(type, listener) };
const send = (type: string, event = {}) => listeners.get(type)?.(event);
let container: { style: { visibility: string } };
let hasFailed: () => boolean;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  listeners.clear();
  container = { style: { visibility: "" } };
  hasFailed = hideUntilDrawn(drawing, container);
});

it("stays hidden until something of the map arrives", () => {
  expect(container.style.visibility).toBe("hidden");
  send("sourcedata");
  expect(container.style.visibility, "the index of the tiles draws nothing").toBe("hidden");
  expect(hasFailed()).toBe(false);
});

it("is seen when the first tile arrives", () => {
  send("sourcedata", { tile: {} });
  expect(container.style.visibility).toBe("");
});

it("fails when the server does not answer, and stays hidden", () => {
  const error = new Error("AJAXError");
  send("error", { error });
  expect(hasFailed()).toBe(true);
  expect(container.style.visibility).toBe("hidden");
  expect(console.error).toHaveBeenCalledWith(error);
});

it("does not fail for a tile that is missing in a map already drawn", () => {
  send("error", { error: new Error("AJAXError") });
  send("sourcedata", { tile: {} });
  send("error", { error: new Error("AJAXError") });
  expect(hasFailed()).toBe(false);
  expect(container.style.visibility).toBe("");
});
