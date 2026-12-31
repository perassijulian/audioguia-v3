import { expect } from "@playwright/test";
import type { BrowserContext, Page, Response } from "@playwright/test";
import { isFilePath, livePathFor } from "../lib/offline/files";

export interface Fix {
  lat: number;
  lng: number;
  accuracyM: number;
}

export type WalkEntry =
  | { kind: "document" }
  | { kind: "play"; file: string; isInsideClick: boolean; hasActivation: boolean }
  | { kind: "audio"; type: string; file: string; time: number }
  | ({ kind: "fix" } & Fix)
  | { kind: "geo-error"; code: number }
  | { kind: "activation"; hasActivation: boolean }
  | { kind: "locked-audio"; result: string }
  | { kind: "play-refused" }
  | { kind: "cut"; from: number; to: number };

const SILENCE = "silence";
export const REPORT_PREFIX = "walk ";

export interface WalkPoint {
  id: string;
  title: string;
  lat: number;
  lng: number;
}

// From content/tours/dev-test.
export const [ONE, TWO, THREE] = [
  { id: "01-uno", title: "Punto uno", lat: -54.79697, lng: -68.3111 },
  { id: "02-dos", title: "Punto dos", lat: -54.79703, lng: -68.31382 },
  { id: "03-tres", title: "Punto tres", lat: -54.7964, lng: -68.31774 },
] as const;
export const AUDIO_DURATION_S = 20;

const DEGREES_PER_METER_NORTH = 1 / 111_195;

export const northOf = ({ lat, lng }: WalkPoint, meters: number, accuracyM = 5): Fix => ({
  lat: lat + meters * DEGREES_PER_METER_NORTH,
  lng,
  accuracyM,
});

export const FAR_AWAY = northOf(ONE, 300);

// Reports from inside the page what the audio element and the geolocation do, without changing it.
//
// It goes through the console because asking with `page.evaluate` counts as a tap of the person in
// both browsers, and a tap is what lets the audio play.
function reportWalk({ prefix, silence }: { prefix: string; silence: string }) {
  const report = (entry: WalkEntry) => console.debug(prefix + JSON.stringify(entry));
  const fileOf = (url: string) =>
    url.startsWith("data:") ? silence : (url.split("/").pop() ?? "");

  report({ kind: "document" });

  // Media events do not bubble, but they can be captured on their way down.
  for (const type of ["playing", "timeupdate", "pause", "ended", "error"]) {
    document.addEventListener(
      type,
      ({ target }) => {
        if (!(target instanceof HTMLAudioElement)) return;
        const { currentSrc, currentTime } = target;
        report({ kind: "audio", type, file: fileOf(currentSrc), time: currentTime });
      },
      true,
    );
  }

  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.isConnected) {
      report({
        kind: "play",
        file: fileOf(this.src),
        // Only while the handler of the click runs: after an `await` it is no longer there.
        isInsideClick: window.event?.type === "click",
        hasActivation: navigator.userActivation.isActive,
      });
    }
    return play.call(this);
  };

  // After the app handled it: what the app does with a reading is reported before the reading.
  const watchPosition = Geolocation.prototype.watchPosition;
  Geolocation.prototype.watchPosition = function (onFix, onError, options) {
    return watchPosition.call(
      this,
      (position) => {
        onFix(position);
        const { latitude, longitude, accuracy } = position.coords;
        report({ kind: "fix", lat: latitude, lng: longitude, accuracyM: accuracy });
      },
      (error) => {
        onError?.(error);
        report({ kind: "geo-error", code: error.code });
      },
      options,
    );
  };
}

const isSameFix = (a: Fix, b: Fix) =>
  Math.abs(a.lat - b.lat) + Math.abs(a.lng - b.lng) + Math.abs(a.accuracyM - b.accuracyM) < 1e-6;

export async function followWalk(context: BrowserContext, page: Page) {
  const entries: WalkEntry[] = [];
  page.on("console", (message) => {
    const text = message.text();
    if (!text.startsWith(REPORT_PREFIX)) return;
    entries.push(JSON.parse(text.slice(REPORT_PREFIX.length)) as WalkEntry);
  });
  await context.addInitScript(reportWalk, { prefix: REPORT_PREFIX, silence: SILENCE });

  // Of the page that is open: a reload starts again.
  const current = () => entries.slice(entries.findLastIndex(({ kind }) => kind === "document"));
  const fixes = () => current().filter((entry) => entry.kind === "fix");
  const audioEvents = (type: string, { id }: WalkPoint) =>
    current().filter(
      (entry) =>
        entry.kind === "audio" && entry.type === type && entry.file.startsWith(`${id}.`),
    ) as Extract<WalkEntry, { kind: "audio" }>[];
  const plays = () => current().filter((entry) => entry.kind === "play");

  const placeAt = ({ lat, lng, accuracyM }: Fix) =>
    context.setGeolocation({ latitude: lat, longitude: lng, accuracy: accuracyM });

  const waitForFix = (fix: Fix, previousCount = 0) =>
    expect
      .poll(
        () => {
          const seen = fixes();
          const last = seen.at(-1);
          return seen.length > previousCount && last !== undefined && isSameFix(last, fix);
        },
        { message: `the app handles the reading ${JSON.stringify(fix)}` },
      )
      .toBe(true);

  return {
    entries,
    current,
    plays,
    audioEvents,
    placeAt,
    waitForFix,

    // Ends when the app has handled the reading, so what it did not start by then, it will not.
    async move(fix: Fix) {
      const previousCount = fixes().length;
      await placeAt(fix);
      await waitForFix(fix, previousCount);
    },

    // The points whose audio the app asked for, in order.
    asked: () =>
      plays()
        .filter(({ file }) => file !== SILENCE)
        .map(({ file }) => file.split(".")[0]),

    async expectSounding(point: WalkPoint, timeout = 10_000) {
      await expect
        .poll(() => audioEvents("playing", point).length, {
          message: `${point.id} fires playing`,
          timeout,
        })
        .toBeGreaterThan(0);
      const start = audioEvents("playing", point).at(-1)!.time;
      await expect
        .poll(() => audioEvents("timeupdate", point).at(-1)?.time ?? 0, {
          message: `the time of ${point.id} moves forward`,
        })
        .toBeGreaterThan(start + 0.5);
    },
  };
}

// Whether the audio did it because of what the person tapped before `entries`. By itself it also pauses
// before its end, and plays again when the walk cuts it.
export function followsTap(entries: WalkEntry[], type: "pause" | "playing", { id }: WalkPoint) {
  const isOnItsOwn = entries.some(
    (entry) => entry.kind === "cut" || (entry.kind === "audio" && entry.type === "ended"),
  );
  const happened = entries.some(
    (entry) =>
      entry.kind === "audio" && entry.type === type && entry.file.startsWith(`${id}.`),
  );
  return happened && !isOnItsOwn;
}

export type Walk = Awaited<ReturnType<typeof followWalk>>;

export const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

export const listenButton = (page: Page, { title }: WalkPoint) => button(page, `Escuchar ${title}`);

// By its title: the button of the point that sounds says Pausar.
export const pointItem = (page: Page, { title }: WalkPoint) =>
  page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

// The list is inside the panel, which starts closed each time the tour starts.
export async function openPoints(page: Page) {
  await button(page, "Ver los puntos").click();
  await expect(button(page, "Ocultar los puntos")).toBeVisible();
}

export async function closePoints(page: Page) {
  await button(page, "Ocultar los puntos").click();
  await expect(button(page, "Ver los puntos")).toBeVisible();
}

// Through the links: a visit that starts in another page once broke the download.
export async function openPreparation(page: Page, slug = "dev-test") {
  await page.goto("/");
  await page.locator(`a[href="/recorridos/${slug}"]`).click();
  await page.getByRole("link", { name: "Hacer el recorrido", exact: true }).click();
  await expect(page).toHaveURL(livePathFor(slug));
  await expect(button(page, "Empezar")).toBeEnabled();
}

export const readyNotice = (page: Page) =>
  page.getByText("Recorrido descargado. Ya funciona sin conexión.", { exact: true });

export async function download(page: Page) {
  await button(page, "Descargar").click();
  await expect(readyNotice(page)).toBeVisible({ timeout: 30_000 });
}

const SERVER_HEADER = "x-powered-by";

type AnsweredBy =
  | "the worker"
  | "the worker, not from the saved copy"
  | "a cache of the server"
  | "a cache of the worker"
  | "nobody";

interface FileAnswer {
  path: string;
  by: AnsweredBy;
}

// The code, styles, fonts and audios that the page asks for from now on, and who answers them. The
// browser can also reuse an answer it already had, and that one does not last.
export function followFiles(page: Page): FileAnswer[] {
  const answers: FileAnswer[] = [];
  const add = (url: string, by: AnsweredBy) => {
    const { pathname: path } = new URL(url);
    if (isFilePath(path)) answers.push({ path, by });
  };
  page.on("response", (response) => {
    // WebKit reports an empty answer with status 0 before the real one of an audio.
    if (response.status() === 0 && response.url().endsWith(".wav")) return;
    // The server always sends an ETag and the saved copy never has it. When the worker does not find
    // the copy it asks for the file, and the cache of the browser can answer it without connection.
    const isFromServer = "etag" in response.headers();
    if (response.fromServiceWorker()) {
      add(response.url(), isFromServer ? "the worker, not from the saved copy" : "the worker");
    } else {
      add(response.url(), isFromServer ? "a cache of the server" : "a cache of the worker");
    }
  });
  page.on("requestfailed", (request) => {
    // Browsers cancel and repeat the requests of an audio, and its sound is checked apart.
    if (!request.url().endsWith(".wav")) add(request.url(), "nobody");
  });
  return answers;
}

export function expectFromWorker(answers: readonly FileAnswer[], pathStart: string) {
  const asked = answers.filter(({ path }) => path.startsWith(pathStart));
  expect(asked.length, `the page asks for ${pathStart}`).toBeGreaterThan(0);
  expect(
    asked.filter(({ by }) => by !== "the worker"),
    `the worker answers ${pathStart}`,
  ).toStrictEqual([]);
}

export async function goOffline(page: Page) {
  // Without this, the missing header in the saved copy would prove nothing.
  const online = await page.request.get(page.url());
  expect(online.headers()[SERVER_HEADER], "the server signs its pages").toBe("Next.js");

  await page.context().setOffline(true);
  const home = await page.evaluate(() =>
    fetch("/", { cache: "no-store" }).then(
      () => "answered",
      () => "failed",
    ),
  );
  expect(home, "without connection, what is not saved fails").toBe("failed");
}

function expectSavedCopy(response: Response | null) {
  expect(response?.status()).toBe(200);
  expect(response?.fromServiceWorker(), "the worker answers the page").toBe(true);
  expect(Object.keys(response!.headers()), "the page is the saved copy").not.toContain(
    SERVER_HEADER,
  );
}

export const reloadFromSavedCopy = async (page: Page) => expectSavedCopy(await page.reload());

// In a new page: after a reload, WebKit reuses from its memory some answers of the worker, and then
// it cannot be known who would answer them. The first page stays open so that its process, with that
// memory, is not given to the new one.
export async function openSavedCopy(page: Page) {
  const newPage = await page.context().newPage();
  const files = followFiles(newPage);
  expectSavedCopy(await newPage.goto(page.url()));
  return { newPage, files };
}
