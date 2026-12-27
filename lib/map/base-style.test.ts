import { readFileSync } from "node:fs";
import type { LayerSpecification } from "maplibre-gl";
import { describe, expect, it } from "vitest";
import { BASE_STYLE } from "./base-style";
import { MAX_INITIAL_ZOOM } from "./zoom";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const LINE = /--line: (#[0-9a-f]{6});/.exec(css)![1];

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`${hex} is not an opaque hex color`);
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string): number {
  const [dark, light] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

// Thin strokes, not a ground, like the outline of the buildings: lighter, they would not be seen.
const STROKES = ["highway_path", "highway_major_casing", "aeroway-runway-casing"];

const paintOf = (layer: LayerSpecification) => (layer.paint ?? {}) as unknown as Record<string, string>;
const groundOf = (layer: LayerSpecification) => {
  const paint = paintOf(layer);
  return paint["background-color"] ?? paint["fill-color"] ?? paint["line-color"];
};

const labels = BASE_STYLE.layers.filter(({ type }) => type === "symbol");
const drawn = BASE_STYLE.layers.filter(({ type }) => type !== "symbol");
const grounds = drawn.filter(({ id }) => !STROKES.includes(id));

describe("BASE_STYLE", () => {
  it.each(grounds.map((layer) => [layer.id, groundOf(layer)]))(
    "shows the border of a heard point over %s (%s)",
    (_id, color) => {
      expect(contrast(LINE, color)).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(labels.map((layer) => [layer.id, paintOf(layer)] as const))(
    "%s can be read over its halo and over everything that is drawn",
    (_id, paint) => {
      const behind = [paint["text-halo-color"], ...drawn.map(groundOf)];
      const worst = Math.min(...behind.map((color) => contrast(paint["text-color"], color)));
      expect(worst).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("draws land, water, green, buildings, streets and paths, and names them", () => {
    expect(BASE_STYLE.layers.map(({ id }) => id)).toEqual(
      expect.arrayContaining([
        "background",
        "water",
        "park",
        "grass",
        "building",
        "highway_minor",
        "highway_major_inner",
        "highway_path",
        "highway-name-minor",
        "highway-name-major",
        "places",
      ]),
    );
  });

  it("names only parks, gardens, museums and monuments, and no shops", () => {
    const fromPoi = BASE_STYLE.layers.filter(
      (layer) => "source-layer" in layer && layer["source-layer"] === "poi",
    );
    expect(fromPoi.map((layer) => "filter" in layer && layer.filter)).toEqual([
      ["match", ["get", "class"], ["park", "museum", "garden", "monument"], true, false],
    ]);
  });

  it.each(["highway-name-minor", "highway-name-major", "places"])(
    "shows %s in the closest view that a map opens with",
    (id) => {
      const layer = BASE_STYLE.layers.find((one) => one.id === id);
      // The zoom of MapLibre is one less than the one of Leaflet.
      expect(layer?.minzoom).toBeLessThanOrEqual(MAX_INITIAL_ZOOM - 1);
    },
  );

  it("asks for everything to OpenFreeMap", () => {
    const urls = JSON.stringify(BASE_STYLE).match(/https?:\/\/[^/"]+/g);
    expect(new Set(urls)).toEqual(new Set(["https://tiles.openfreemap.org"]));
  });
});
