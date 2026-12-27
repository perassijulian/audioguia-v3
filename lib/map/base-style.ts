// The Positron style of OpenFreeMap, cut down to what a city needs and painted with the colors of the
// app. Origin and licenses: base-style.LICENSE.md.
import type {
  ExpressionSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

// Light enough for the border of a heard point, `--line`, to reach 3:1 over all of them. The edges and
// the paths are thin strokes and stay darker, to be seen.
const LAND = "#f1eee6";
const RESIDENTIAL = "#efebe1";
const WATER = "#c8e8ec";
const GREEN = "#d3ebc9";
const WOOD = "#dfecd7";
const BUILDING = "#e8e2d5";
const STREET = "#ffffff";
const STREET_EDGE = "#d2cabb";
const PATH = "#cdc1aa";
const RUNWAY = "#e6e2d8";
const RUNWAY_EDGE = "#d0cabb";

const INK = "#3a5260";
const CITY_INK = "#0b2230";
const WATER_INK = "#0f3d4f";
const GREEN_INK = "#2b5030";
const HALO = "#fbfaf6";

export const BASE_SOURCE = "openmaptiles";
const REGULAR = ["Noto Sans Regular"];
const ITALIC = ["Noto Sans Italic"];

const AREAS: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["MultiPolygon", "Polygon"],
  true,
  false,
];
const LINES: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["LineString", "MultiLineString"],
  true,
  false,
];
const POINTS: ExpressionSpecification = [
  "match",
  ["geometry-type"],
  ["MultiPoint", "Point"],
  true,
  false,
];
const MINOR: ExpressionSpecification = [
  "match",
  ["get", "class"],
  ["minor", "service", "track"],
  true,
  false,
];
const MAJOR: ExpressionSpecification = [
  "match",
  ["get", "class"],
  ["primary", "secondary", "tertiary", "trunk"],
  true,
  false,
];

const NAME: ExpressionSpecification = ["coalesce", ["get", "name:es"], ["get", "name"]];

const ROUND = { "line-cap": "round", "line-join": "round" } as const;

const WATER_NAME: SymbolLayerSpecification["layout"] = {
  "text-field": NAME,
  "text-font": ITALIC,
  "text-letter-spacing": 0.2,
  "text-max-width": 5,
  "text-size": 14,
};
const WATER_NAME_PAINT: SymbolLayerSpecification["paint"] = {
  "text-color": WATER_INK,
  "text-halo-color": HALO,
  "text-halo-width": 1,
};

const STREET_NAME: SymbolLayerSpecification["layout"] = {
  "symbol-placement": "line",
  "text-field": NAME,
  "text-font": REGULAR,
  "text-rotation-alignment": "map",
  "text-size": ["interpolate", ["linear"], ["zoom"], 13, 12, 14, 13],
};
const STREET_NAME_PAINT: SymbolLayerSpecification["paint"] = {
  "text-color": INK,
  "text-halo-color": HALO,
  "text-halo-width": 1.5,
};

const PLACE_NAME_PAINT: SymbolLayerSpecification["paint"] = {
  "text-halo-color": HALO,
  "text-halo-blur": 1,
  "text-halo-width": 1,
};

export const BASE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    [BASE_SOURCE]: { type: "vector", url: "https://tiles.openfreemap.org/planet" },
  },
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  layers: [
    { id: "background", type: "background", paint: { "background-color": LAND } },
    {
      id: "park",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "park",
      filter: AREAS,
      paint: { "fill-color": GREEN },
    },
    {
      id: "water",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "water",
      filter: ["all", AREAS, ["!=", ["get", "brunnel"], "tunnel"]],
      paint: { "fill-color": WATER },
    },
    {
      id: "landuse_residential",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "landuse",
      maxzoom: 16,
      filter: ["all", AREAS, ["==", ["get", "class"], "residential"]],
      paint: { "fill-color": RESIDENTIAL, "fill-opacity": 0.6 },
    },
    {
      id: "landcover_wood",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "landcover",
      minzoom: 10,
      filter: ["all", AREAS, ["==", ["get", "class"], "wood"]],
      paint: {
        "fill-color": WOOD,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0, 12, 1],
      },
    },
    {
      id: "grass",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "landcover",
      filter: ["==", ["get", "class"], "grass"],
      paint: { "fill-color": GREEN },
    },
    {
      id: "waterway",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "waterway",
      filter: LINES,
      paint: { "line-color": WATER },
    },
    {
      id: "building",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "building",
      minzoom: 12,
      paint: { "fill-color": BUILDING, "fill-outline-color": "#d5cdbd" },
    },
    {
      id: "aeroway-taxiway",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "aeroway",
      minzoom: 12,
      filter: ["==", ["get", "class"], "taxiway"],
      layout: ROUND,
      paint: {
        "line-color": RUNWAY,
        "line-width": ["interpolate", ["exponential", 1.55], ["zoom"], 13, 1.8, 20, 20],
      },
    },
    {
      id: "aeroway-runway-casing",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "aeroway",
      minzoom: 11,
      filter: ["==", ["get", "class"], "runway"],
      layout: ROUND,
      paint: {
        "line-color": RUNWAY_EDGE,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 6, 17, 55],
      },
    },
    {
      id: "aeroway-area",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "aeroway",
      minzoom: 13,
      filter: ["all", AREAS, ["match", ["get", "class"], ["runway", "taxiway"], true, false]],
      paint: {
        "fill-color": RUNWAY,
        "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14, 1],
      },
    },
    {
      id: "aeroway-runway",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "aeroway",
      minzoom: 11,
      filter: ["all", LINES, ["==", ["get", "class"], "runway"]],
      layout: ROUND,
      paint: {
        "line-color": RUNWAY,
        "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 11, 4, 17, 50],
      },
    },
    {
      id: "road_area_pier",
      type: "fill",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      filter: ["all", AREAS, ["==", ["get", "class"], "pier"]],
      paint: { "fill-color": LAND },
    },
    {
      id: "road_pier",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      filter: ["all", LINES, ["==", ["get", "class"], "pier"]],
      layout: ROUND,
      paint: {
        "line-color": LAND,
        "line-width": ["interpolate", ["exponential", 1.2], ["zoom"], 15, 1, 17, 4],
      },
    },
    {
      id: "highway_path",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      filter: ["all", LINES, ["==", ["get", "class"], "path"]],
      layout: ROUND,
      paint: {
        "line-color": PATH,
        "line-width": ["interpolate", ["exponential", 1.2], ["zoom"], 13, 1, 20, 10],
      },
    },
    {
      id: "highway_minor",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      minzoom: 8,
      filter: ["all", LINES, MINOR],
      layout: ROUND,
      paint: {
        "line-color": STREET,
        "line-width": ["interpolate", ["exponential", 1.55], ["zoom"], 13, 1.8, 20, 20],
      },
    },
    {
      id: "highway_major_casing",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["all", LINES, MAJOR],
      paint: {
        "line-color": STREET_EDGE,
        "line-width": ["interpolate", ["exponential", 1.3], ["zoom"], 10, 3, 20, 23],
      },
    },
    {
      id: "highway_major_inner",
      type: "line",
      source: BASE_SOURCE,
      "source-layer": "transportation",
      minzoom: 11,
      filter: ["all", LINES, MAJOR],
      layout: ROUND,
      paint: {
        "line-color": STREET,
        "line-width": ["interpolate", ["exponential", 1.3], ["zoom"], 10, 2, 20, 20],
      },
    },
    {
      id: "waterway_line_label",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "waterway",
      minzoom: 10,
      filter: LINES,
      layout: { ...WATER_NAME, "symbol-placement": "line", "symbol-spacing": 350 },
      paint: WATER_NAME_PAINT,
    },
    {
      id: "water_name_point_label",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "water_name",
      filter: POINTS,
      layout: WATER_NAME,
      paint: WATER_NAME_PAINT,
    },
    {
      id: "water_name_line_label",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "water_name",
      filter: LINES,
      layout: { ...WATER_NAME, "symbol-placement": "line", "symbol-spacing": 350 },
      paint: WATER_NAME_PAINT,
    },
    {
      id: "highway-name-path",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "transportation_name",
      minzoom: 15.5,
      filter: ["==", ["get", "class"], "path"],
      layout: STREET_NAME,
      paint: STREET_NAME_PAINT,
    },
    {
      id: "highway-name-minor",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "transportation_name",
      minzoom: 15,
      filter: ["all", LINES, MINOR],
      layout: STREET_NAME,
      paint: STREET_NAME_PAINT,
    },
    {
      id: "highway-name-major",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "transportation_name",
      minzoom: 12.2,
      filter: MAJOR,
      layout: STREET_NAME,
      paint: STREET_NAME_PAINT,
    },
    {
      id: "label_other",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "place",
      minzoom: 8,
      filter: [
        "match",
        ["get", "class"],
        ["city", "continent", "country", "state", "town", "village"],
        false,
        true,
      ],
      layout: {
        "text-field": NAME,
        "text-font": ITALIC,
        "text-letter-spacing": 0.1,
        "text-max-width": 9,
        "text-size": ["interpolate", ["linear"], ["zoom"], 8, 9, 12, 10],
        "text-transform": "uppercase",
      },
      paint: { ...PLACE_NAME_PAINT, "text-color": INK },
    },
    {
      id: "label_village",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "place",
      minzoom: 9,
      filter: ["==", ["get", "class"], "village"],
      layout: {
        "text-anchor": "bottom",
        "text-field": NAME,
        "text-font": REGULAR,
        "text-max-width": 8,
        "text-size": ["interpolate", ["exponential", 1.2], ["zoom"], 7, 10, 11, 12],
      },
      paint: { ...PLACE_NAME_PAINT, "text-color": INK },
    },
    {
      id: "label_town",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "place",
      minzoom: 6,
      filter: ["==", ["get", "class"], "town"],
      layout: {
        "text-anchor": "bottom",
        "text-field": NAME,
        "text-font": REGULAR,
        "text-max-width": 8,
        "text-size": ["interpolate", ["exponential", 1.2], ["zoom"], 7, 12, 11, 14],
      },
      paint: { ...PLACE_NAME_PAINT, "text-color": CITY_INK },
    },
    {
      id: "label_city",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "place",
      minzoom: 3,
      filter: ["==", ["get", "class"], "city"],
      layout: {
        "text-anchor": "bottom",
        "text-field": NAME,
        "text-font": REGULAR,
        "text-max-width": 8,
        "text-size": ["interpolate", ["exponential", 1.2], ["zoom"], 4, 11, 7, 13, 11, 18],
      },
      paint: { ...PLACE_NAME_PAINT, "text-color": CITY_INK },
    },
    {
      id: "places",
      type: "symbol",
      source: BASE_SOURCE,
      "source-layer": "poi",
      minzoom: 15,
      filter: ["match", ["get", "class"], ["park", "museum", "garden", "monument"], true, false],
      layout: {
        "text-field": NAME,
        "text-font": REGULAR,
        "text-max-width": 8,
        "text-size": 12,
      },
      paint: { "text-color": GREEN_INK, "text-halo-color": HALO, "text-halo-width": 1.5 },
    },
  ],
};
