import type { Vertex } from "../content/walking-route";
import type { LatLng } from "../geo/distance";
import { MAX_INITIAL_ZOOM } from "./zoom";

/** The image of a walk, in the pixels of a phone. The saved image depends on all of these. */
export const VIEW = {
  width: 358,
  height: 190,
  /** Room for the circle of a stop on the edge. */
  margin: 24,
  /** Of MapLibre, whose tiles are twice as wide as the ones of Leaflet. */
  maxZoom: MAX_INITIAL_ZOOM - 1,
} as const;

const WORLD_PX = 512;

interface Pixel {
  x: number;
  y: number;
}

// Web Mercator, the projection of the map, with the world going from 0 to 1.
function toWorld([lat, lng]: Vertex): Pixel {
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: lng / 360 + 0.5,
    y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI),
  };
}

const fromWorld = ({ x, y }: Pixel): LatLng => ({
  lat: (Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) * 180) / Math.PI,
  lng: (x - 0.5) * 360,
});

export interface Frame {
  center: LatLng;
  zoom: number;
  project: (vertex: Vertex) => Pixel;
}

/** Fits the vertices, which cannot be empty, in the middle of the view. */
export function frameOf(vertices: readonly Vertex[]): Frame {
  const world = vertices.map(toWorld);
  const xs = world.map(({ x }) => x);
  const ys = world.map(({ y }) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];

  const { width, height, margin, maxZoom } = VIEW;
  const scale = Math.min(
    (width - 2 * margin) / (right - left),
    (height - 2 * margin) / (bottom - top),
    WORLD_PX * 2 ** maxZoom,
  );
  const middle = { x: (left + right) / 2, y: (top + bottom) / 2 };
  return {
    center: fromWorld(middle),
    zoom: Math.log2(scale / WORLD_PX),
    project: (vertex) => {
      const { x, y } = toWorld(vertex);
      return {
        x: (x - middle.x) * scale + width / 2,
        y: (y - middle.y) * scale + height / 2,
      };
    },
  };
}

export interface Walk {
  points: readonly LatLng[];
  /** What `pathLines` gives. */
  lines: readonly (readonly Vertex[])[];
}

/** Everything that has to be in sight: the walk can go around the points. */
export const verticesOf = ({ points, lines }: Walk): Vertex[] => [
  ...points.map(({ lat, lng }): Vertex => [lat, lng]),
  ...lines.flat(),
];

export interface RouteDrawing {
  /** For the `d` of an SVG path. */
  path: string;
  stops: Pixel[];
}

const round = (value: number) => Math.round(value * 10) / 10;

/** The walk and its stops, in the pixels of the view. */
export function routeDrawing(walk: Walk): RouteDrawing {
  if (walk.points.length === 0) return { path: "", stops: [] };
  const { project } = frameOf(verticesOf(walk));
  const place = (vertex: Vertex): Pixel => {
    const { x, y } = project(vertex);
    return { x: round(x), y: round(y) };
  };
  const toPath = (line: readonly Vertex[]) => {
    const places = line.map(place).map(({ x, y }) => `${x} ${y}`);
    return `M${places.filter((text, i) => text !== places[i - 1]).join("L")}`;
  };
  return {
    path: walk.lines.map(toPath).join(""),
    stops: walk.points.map(({ lat, lng }) => place([lat, lng])),
  };
}
