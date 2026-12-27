import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type LaunchOptions } from "@playwright/test";
import type { StyleSpecification } from "maplibre-gl";
import { BASE_STYLE } from "./base-style";
import type { DrawBackground } from "./generate-image";
import { VIEW } from "./route-drawing";

// Nobody answers there: the page and MapLibre come from this process.
const ORIGIN = "http://map.localhost";
const MAPLIBRE_FILES = ["maplibre-gl.mjs", "maplibre-gl-worker.mjs"];
const TIMEOUT_MS = 60_000;
/** For the phones with the sharpest screens. */
const PIXEL_RATIO = 3;
const QUALITY = 0.8;

// In a small image the names are noise, and they would end up under the walk.
const UNNAMED_STYLE: StyleSpecification = {
  ...BASE_STYLE,
  glyphs: undefined,
  layers: BASE_STYLE.layers.filter(({ type }) => type !== "symbol"),
};

// As text because it runs in the browser, and what compiles this file adds to its functions a helper
// that does not exist there.
const pageFor = ({ center, zoom }: Parameters<DrawBackground>[0]) => `<!doctype html>
<div id="map" style="width: ${VIEW.width}px; height: ${VIEW.height}px"></div>
<script type="module">
  import { Map, setWorkerUrl } from "/maplibre-gl.mjs";
  setWorkerUrl("${ORIGIN}/maplibre-gl-worker.mjs");
  window.drawing = new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error("el mapa no terminó de dibujarse a tiempo")), ${TIMEOUT_MS});
    const map = new Map({
      container: "map",
      style: ${JSON.stringify(UNNAMED_STYLE)},
      center: [${center.lng}, ${center.lat}],
      zoom: ${zoom},
      pixelRatio: ${PIXEL_RATIO},
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      canvasContextAttributes: { preserveDrawingBuffer: true },
    });
    map.on("error", ({ error }) => reject(error));
    map.once("idle", () => resolve(map.getCanvas().toDataURL("image/webp", ${QUALITY})));
  });
  // Whoever waits for it comes later.
  window.drawing.catch(() => {});
</script>`;

const PREFIX = "data:image/webp;base64,";

export const drawWithChromium =
  (launchOptions: LaunchOptions = {}): DrawBackground =>
  async (frame) => {
    const browser = await chromium.launch(launchOptions);
    try {
      const page = await browser.newPage();
      await page.route(`${ORIGIN}/**`, async (route) => {
        const name = new URL(route.request().url()).pathname.slice(1);
        if (name === "") return route.fulfill({ contentType: "text/html", body: pageFor(frame) });
        if (!MAPLIBRE_FILES.includes(name)) return route.fulfill({ status: 404 });
        const file = path.join(process.cwd(), "node_modules/maplibre-gl/dist", name);
        return route.fulfill({ contentType: "text/javascript", body: await readFile(file) });
      });
      await page.goto(ORIGIN);
      const image: unknown = await page.evaluate("window.drawing");
      if (typeof image !== "string" || !image.startsWith(PREFIX)) {
        throw new Error("el navegador no dio una imagen WebP");
      }
      return Buffer.from(image.slice(PREFIX.length), "base64");
    } finally {
      await browser.close();
    }
  };
