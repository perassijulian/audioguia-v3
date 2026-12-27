import { describe, expect, it } from "vitest";
import { frameOf, routeDrawing, VIEW } from "./route-drawing";
import type { Vertex } from "../content/walking-route";

const at = (lat: number, lng: number): Vertex => [lat, lng];
const stopsOf = (points: Vertex[]) =>
  routeDrawing({ points: points.map(([lat, lng]) => ({ lat, lng })), lines: [points] }).stops;

const WIDE = [at(-54.8, -68.33), at(-54.801, -68.29)];
const TALL = [at(-54.82, -68.3), at(-54.79, -68.301)];

describe("frameOf", () => {
  it.each([
    { name: "a wide walk", vertices: WIDE },
    { name: "a tall walk", vertices: TALL },
  ])("puts $name in the middle, as big as the margin lets", ({ vertices }) => {
    const { project } = frameOf(vertices);
    const [a, b] = vertices.map(project);
    expect((a.x + b.x) / 2).toBeCloseTo(VIEW.width / 2);
    expect((a.y + b.y) / 2).toBeCloseTo(VIEW.height / 2);
    const margins = [Math.min(a.x, b.x), Math.min(a.y, b.y)];
    expect(Math.min(...margins)).toBeCloseTo(VIEW.margin);
  });

  it("has the north up and the east to the right", () => {
    const { project } = frameOf([at(-54.82, -68.32), at(-54.8, -68.3)]);
    const [southwest, northeast] = [at(-54.82, -68.32), at(-54.8, -68.3)].map(project);
    expect(southwest.y).toBeGreaterThan(northeast.y);
    expect(southwest.x).toBeLessThan(northeast.x);
  });

  it("with a single point, does not go closer than the limit", () => {
    const { center, zoom, project } = frameOf([at(-51.7295, -72.506)]);
    expect(zoom).toBe(VIEW.maxZoom);
    expect(center.lat).toBeCloseTo(-51.7295);
    expect(center.lng).toBeCloseTo(-72.506);
    expect(project(at(-51.7295, -72.506))).toEqual({ x: VIEW.width / 2, y: VIEW.height / 2 });
  });

  // The world of MapLibre is 512 px wide with zoom 0.
  it("measures the zoom like MapLibre", () => {
    const { zoom, project } = frameOf(WIDE);
    const [a, b] = [at(-54.8, -68.33), at(-54.8, -68.29)].map(project);
    expect(b.x - a.x).toBeCloseTo((0.04 / 360) * 512 * 2 ** zoom);
  });
});

describe("routeDrawing", () => {
  it("draws each line and each stop", () => {
    const { path, stops } = routeDrawing({
      points: [
        { lat: -54.8, lng: -68.33 },
        { lat: -54.8, lng: -68.29 },
      ],
      lines: [
        [at(-54.8, -68.33), at(-54.8, -68.31)],
        [at(-54.8, -68.31), at(-54.8, -68.29)],
      ],
    });
    expect(path).toBe("M24 95L179 95M179 95L334 95");
    expect(stops).toEqual([
      { x: 24, y: 95 },
      { x: 334, y: 95 },
    ]);
  });

  it("frames the walk too, when it goes around the points", () => {
    const { stops } = routeDrawing({
      points: [{ lat: -54.8, lng: -68.3 }],
      lines: [[at(-54.8, -68.3), at(-54.8, -68.34)]],
    });
    expect(stops).toEqual([{ x: 334, y: 95 }]);
  });

  it("does not repeat the vertices that fall in the same place", () => {
    const near = at(-54.8000001, -68.3300001);
    const { path } = routeDrawing({ points: [{ lat: -54.8, lng: -68.33 }], lines: [[WIDE[0], near, WIDE[1]]] });
    expect(path.match(/[ML]/g)).toHaveLength(2);
  });

  it("with a single point there is no line", () => {
    const drawing = routeDrawing({ points: [{ lat: -51.7295, lng: -72.506 }], lines: [] });
    expect(drawing).toEqual({ path: "", stops: [{ x: 179, y: 95 }] });
  });

  it("without points there is nothing", () => {
    expect(routeDrawing({ points: [], lines: [] })).toEqual({ path: "", stops: [] });
  });

  it("keeps every stop inside", () => {
    for (const { x, y } of stopsOf(TALL)) {
      expect(x).toBeGreaterThanOrEqual(VIEW.margin);
      expect(x).toBeLessThanOrEqual(VIEW.width - VIEW.margin);
      expect(y).toBeGreaterThanOrEqual(VIEW.margin);
      expect(y).toBeLessThanOrEqual(VIEW.height - VIEW.margin);
    }
  });
});
