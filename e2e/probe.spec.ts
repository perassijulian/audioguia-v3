import { expect, test } from "@playwright/test";
import type { BrowserContext, Page, Response, TestInfo } from "@playwright/test";
import { openGateway } from "./gateway";
import {
  audioReport,
  expectSounding,
  FAKE_TILE_HEADER,
  fakeTiles,
  northOf,
  openPreparation,
  placeAt,
  POINTS,
  readLog,
  recordWalk,
  sendFix,
  startButton,
  waitForFix,
} from "./walk";

// Short check of what each browser of Playwright can do, before the whole walk depends on it.
// Every result is printed, also when it is the expected one: the log is the evidence.

const [ONE, TWO] = POINTS;
const FAR_AWAY = northOf(ONE, 300);

const print = ({ project }: TestInfo, what: string, data: unknown) =>
  console.log(`[probe] ${project.name} | ${what} | ${JSON.stringify(data)}`);

test.beforeEach(async ({ context, page }, info) => {
  page.on("console", (message) => {
    if (message.type() !== "log") print(info, `console ${message.type()}`, message.text());
  });
  page.on("pageerror", (error) => print(info, "page error", String(error)));
  page.on("requestfailed", (request) =>
    print(info, "request failed", [request.url(), request.failure()?.errorText]),
  );
  await recordWalk(context);
  await placeAt(context, FAR_AWAY);
});

const workerReport = (page: Page) =>
  page.evaluate(async () => {
    const hasWorkers = "serviceWorker" in navigator;
    const names = "caches" in window ? await caches.keys() : [];
    const registration = hasWorkers ? await navigator.serviceWorker.getRegistration() : undefined;
    return {
      isSecureContext,
      hasWorkers,
      hasCaches: "caches" in window,
      hasLocks: "locks" in navigator,
      controller: hasWorkers ? (navigator.serviceWorker.controller?.scriptURL ?? null) : null,
      scope: registration?.scope ?? null,
      active: registration?.active?.state ?? null,
      saved: await Promise.all(
        names.map(async (name) => [name, (await (await caches.open(name)).keys()).length]),
      ),
    };
  });

const FINAL_STATUS =
  /Ya funciona sin conexión|quedó incompleta|no se puede guardar|No hay lugar|Recargá la página/;

async function download(page: Page, info: TestInfo) {
  // Without this, its absence in the saved copy would prove nothing.
  const online = await page.request.get(page.url());
  expect(online.headers()["x-powered-by"], "the server names itself").toBe("Next.js");
  print(info, "before the download", await workerReport(page));
  await page.getByRole("button", { name: "Descargar", exact: true }).click();
  const status = page.getByText(FINAL_STATUS);
  try {
    await expect(status).toBeVisible({ timeout: 30_000 });
    print(info, "status of the download", await status.textContent());
  } finally {
    print(info, "after the download", await workerReport(page));
  }
  await expect(status).toContainText("Ya funciona sin conexión");
}

const describeResponse = async (response: Response | null) =>
  response && {
    status: response.status(),
    fromServiceWorker: response.fromServiceWorker(),
    headers: await response.allHeaders(),
  };

const tryFetch = (page: Page, path: string) =>
  page.evaluate(
    (url) =>
      fetch(url, { cache: "no-store" }).then(
        ({ status }) => `answered ${status}`,
        (error: unknown) => `failed: ${String(error)}`,
      ),
    path,
  );

async function reloadAndPlayWithoutNetwork(page: Page, info: TestInfo) {
  print(info, "without network, a page that the worker leaves alone", await tryFetch(page, "/"));
  print(
    info,
    "without network, a file that only the worker asks for",
    await tryFetch(page, "/_next/static/not-saved.js"),
  );

  const url = page.url();
  try {
    const response = await page.reload({ timeout: 20_000 });
    print(info, "reload without network", await describeResponse(response));
    // The saved copy keeps only the type, and the server always adds this header.
    expect.soft(response?.headers()["x-powered-by"], "comes from the copy").toBeUndefined();
  } catch (error) {
    print(info, "the reload failed", String(error));
    const opened = await page.goto(url, { timeout: 20_000 }).then(describeResponse, String);
    print(info, "opening the address instead", opened);
    throw error;
  }

  print(info, "after the reload", await workerReport(page));
  await expect(startButton(page)).toBeEnabled();
  await startButton(page).click();
  await page.getByRole("button", { name: `Escuchar ${TWO.title}`, exact: true }).click();
  await expectSoundingAndPrint(page, info, TWO.id);
}

async function expectSoundingAndPrint(page: Page, info: TestInfo, pointId: string) {
  try {
    await expectSounding(page, pointId);
  } finally {
    print(info, "audio", await audioReport(page));
  }
}

test("geolocation: permission granted, and each reading arrives once", async ({
  context,
  page,
}, info) => {
  await fakeTiles(context);
  await openPreparation(page);
  await startButton(page).click();

  const sent = [FAR_AWAY, northOf(ONE, 250), northOf(ONE, 200, 80), northOf(ONE, 150)];
  try {
    await waitForFix(page, FAR_AWAY);
    for (const fix of sent.slice(1)) await sendFix(page, fix);
  } finally {
    const { fixes, geoErrors } = await readLog(page);
    print(info, "readings", { sent, received: fixes, geoErrors });
  }
  expect((await readLog(page)).fixes).toHaveLength(sent.length);
});

test("audio: plays by hand after Empezar", async ({ context, page }, info) => {
  await fakeTiles(context);
  await openPreparation(page);
  await startButton(page).click();
  await page.getByRole("button", { name: `Escuchar ${ONE.title}`, exact: true }).click();
  await expectSoundingAndPrint(page, info, ONE.id);
});

test("audio: plays by itself on arrival, with no tap but Empezar", async ({
  context,
  page,
}, info) => {
  await fakeTiles(context);
  await openPreparation(page);
  print(
    info,
    "the browser already counts a tap before Empezar",
    await page.evaluate(() => navigator.userActivation?.hasBeenActive ?? "unknown"),
  );
  await startButton(page).click();
  await waitForFix(page, FAR_AWAY);
  await sendFix(page, northOf(ONE, 6));
  await sendFix(page, northOf(ONE, 3));
  await expectSoundingAndPrint(page, info, ONE.id);
});

test("service worker: registers, controls the page and the download ends", async ({
  context,
  page,
}, info) => {
  await fakeTiles(context);
  const tiles: (string | undefined)[] = [];
  page.on("response", (response) => {
    if (response.url().includes("openstreetmap")) {
      tiles.push(response.headers()[FAKE_TILE_HEADER]);
    }
  });

  await openPreparation(page);
  await download(page, info);
  expect((await workerReport(page)).controller).toContain("/_next/static/service-worker/");

  await startButton(page).click();
  await expect(page.locator(".leaflet-tile-loaded").first()).toBeAttached();
  print(info, "tiles with a worker in control", tiles);
  expect(tiles.filter((header) => header !== "yes")).toEqual([]);
});

// Tells apart a browser without service workers from one that loses them when routing is on.
async function avoidTilesWithoutRouting(context: BrowserContext) {
  await context.addInitScript(() => {
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...src,
      set(value: string) {
        src.set!.call(this, value.includes("openstreetmap") ? "data:," : value);
      },
    });
  });
}

test("service worker: the same without intercepting requests", async ({ context, page }, info) => {
  await avoidTilesWithoutRouting(context);
  await openPreparation(page);
  await download(page, info);
});

test("offline with setOffline: the reload answers and the audio plays", async ({
  context,
  page,
}, info) => {
  await fakeTiles(context);
  await openPreparation(page);
  await download(page, info);
  await context.setOffline(true);
  await reloadAndPlayWithoutNetwork(page, info);
});

test("offline with the server gone: the reload answers and the audio plays", async ({
  baseURL,
  context,
  page,
}, info) => {
  const gateway = await openGateway(baseURL!);
  try {
    await fakeTiles(context);
    await openPreparation(page, gateway.origin);
    await download(page, info);
    await gateway.cut();
    await reloadAndPlayWithoutNetwork(page, info);
  } finally {
    await gateway.cut();
  }
});
