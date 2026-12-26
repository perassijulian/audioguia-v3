import { expect } from "@playwright/test";
import type { BrowserContext, Page } from "@playwright/test";

export interface AudioRecord {
  type: string;
  file: string;
  currentTime: number;
}

export interface FixRecord {
  lat: number;
  lng: number;
  accuracyM: number;
}

export interface WalkLog {
  audio: AudioRecord[];
  fixes: FixRecord[];
  geoErrors: number[];
}

declare global {
  interface Window {
    walkLog: WalkLog;
  }
}

// From content/tours/dev-test.
export const POINTS = [
  { id: "01-uno", title: "Punto uno", lat: -54.8075, lng: -68.304 },
  { id: "02-dos", title: "Punto dos", lat: -54.8075, lng: -68.306 },
  { id: "03-tres", title: "Punto tres", lat: -54.8075, lng: -68.308 },
] as const;

export const GOOD_ACCURACY_M = 5;
const DEGREES_PER_METER_NORTH = 1 / 111_195;

export const northOf = (
  { lat, lng }: { lat: number; lng: number },
  meters: number,
  accuracyM = GOOD_ACCURACY_M,
): FixRecord => ({ lat: lat + meters * DEGREES_PER_METER_NORTH, lng, accuracyM });

// Writes down what the audio element and the geolocation report, without changing it. A reading is
// written after the app handled it, so finding it here means that it was processed.
export async function recordWalk(context: BrowserContext) {
  await context.addInitScript(() => {
    const log: Window["walkLog"] = { audio: [], fixes: [], geoErrors: [] };
    window.walkLog = log;

    // Media events do not bubble, but they can be captured on their way down.
    for (const type of ["playing", "pause", "ended", "error"]) {
      document.addEventListener(
        type,
        ({ target }) => {
          if (!(target instanceof HTMLAudioElement)) return;
          const src = target.currentSrc || target.src;
          log.audio.push({
            type,
            file: src.startsWith("data:") ? "silence" : (src.split("/").pop() ?? ""),
            currentTime: target.currentTime,
          });
        },
        true,
      );
    }

    const watchPosition = Geolocation.prototype.watchPosition;
    Geolocation.prototype.watchPosition = function (onFix, onError, options) {
      return watchPosition.call(
        this,
        (position) => {
          onFix(position);
          const { latitude, longitude, accuracy } = position.coords;
          log.fixes.push({ lat: latitude, lng: longitude, accuracyM: accuracy });
        },
        (error) => {
          onError?.(error);
          log.geoErrors.push(error.code);
        },
        options,
      );
    };
  });
}

export const TILES = "https://tile.openstreetmap.org/**";
export const FAKE_TILE_HEADER = "x-fake-tile";
const EMPTY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

export const fakeTiles = (context: BrowserContext) =>
  context.route(TILES, (route) =>
    route.fulfill({
      contentType: "image/png",
      headers: { [FAKE_TILE_HEADER]: "yes", "access-control-allow-origin": "*" },
      body: EMPTY_PNG,
    }),
  );

export const startButton = (page: Page) =>
  page.getByRole("button", { name: "Empezar", exact: true });

export async function openPreparation(page: Page, origin = "") {
  await page.goto(`${origin}/`);
  await page.getByRole("link", { name: "Recorrido de prueba", exact: true }).click();
  await page.getByRole("link", { name: "Hacer el recorrido", exact: true }).click();
  await expect(page).toHaveURL(/\/recorridos\/dev-test\/en-vivo$/);
  await expect(startButton(page)).toBeEnabled();
}

const toGeolocation = ({ lat, lng, accuracyM }: FixRecord) => ({
  latitude: lat,
  longitude: lng,
  accuracy: accuracyM,
});

export const placeAt = (context: BrowserContext, fix: FixRecord) =>
  context.setGeolocation(toGeolocation(fix));

export const readLog = (page: Page) => page.evaluate(() => window.walkLog);

export async function waitForFix(page: Page, fix: FixRecord) {
  const distanceToLast = async () => {
    const last = (await readLog(page)).fixes.at(-1);
    if (last === undefined) return Infinity;
    return (
      Math.abs(last.lat - fix.lat) +
      Math.abs(last.lng - fix.lng) +
      Math.abs(last.accuracyM - fix.accuracyM)
    );
  };
  await expect
    .poll(distanceToLast, { message: `the app processes ${JSON.stringify(fix)}` })
    .toBeLessThan(1e-6);
}

export async function sendFix(page: Page, fix: FixRecord) {
  await placeAt(page.context(), fix);
  await waitForFix(page, fix);
}

const readAudio = (page: Page) =>
  page.evaluate(() => {
    const { currentSrc, currentTime, paused, readyState, error } =
      document.querySelector("audio")!;
    return {
      file: currentSrc.startsWith("data:") ? "silence" : (currentSrc.split("/").pop() ?? ""),
      currentTime,
      paused,
      readyState,
      error: error && `${error.code} ${error.message}`,
    };
  });

export async function audioReport(page: Page) {
  return { element: await readAudio(page), events: (await readLog(page)).audio };
}

export async function expectSounding(page: Page, pointId: string) {
  await expect
    .poll(
      async () =>
        (await readLog(page)).audio.some(
          ({ type, file }) => type === "playing" && file.startsWith(`${pointId}.`),
        ),
      { message: `${pointId} fires playing`, timeout: 15_000 },
    )
    .toBe(true);

  const { currentTime: start } = await readAudio(page);
  await expect
    .poll(
      async () => {
        const { file, currentTime, paused } = await readAudio(page);
        return file.startsWith(`${pointId}.`) && !paused && currentTime > start + 0.5;
      },
      { message: `the time of ${pointId} moves forward` },
    )
    .toBe(true);
}
