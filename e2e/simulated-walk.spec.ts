import { expect, test as base } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { cacheNameFor, livePathFor, manifestPathFor } from "../lib/offline/files";
import type { OfflineManifest } from "../lib/offline/files";
import {
  AUDIO_DURATION_S,
  button,
  closePoints,
  download,
  expectFromWorker,
  FAR_AWAY,
  followFiles,
  followWalk,
  goOffline,
  listenButton,
  northOf,
  ONE,
  openPoints,
  openPreparation,
  openSavedCopy,
  pointItem,
  readyNotice,
  reloadFromSavedCopy,
  REPORT_PREFIX,
  THREE,
  TWO,
} from "./walk";
import type { Walk, WalkEntry } from "./walk";

const MAP_SERVER = "https://tiles.openfreemap.org/";

const isLocal = (url: string) => new URL(url).hostname === "localhost";

const test = base.extend<{ walk: Walk; externalUrls: string[] }>({
  // In every test: with the permission granted and no location, WebKit delivers one made of NaN.
  walk: [
    async ({ context, page }, provide, info) => {
      const walk = await followWalk(context, page);
      await walk.placeAt(FAR_AWAY);
      await provide(walk);
      if (info.status !== info.expectedStatus) {
        const entries = walk.entries.filter(
          (entry) => !(entry.kind === "audio" && entry.type === "timeupdate"),
        );
        const body = entries.map((entry) => JSON.stringify(entry)).join("\n");
        await info.attach("walk.txt", { body, contentType: "text/plain" });
        console.log(`Walk of "${info.title}" in ${info.project.name}:\n${body}`);
      }
    },
    { auto: true },
  ],
  // The proxy of the configuration refuses every other site, like the one of the map tiles.
  externalUrls: [
    async ({ context }, provide) => {
      const asked: string[] = [];
      const answered: string[] = [];
      const isExternal = (url: string) => url.startsWith("http") && !isLocal(url);
      context.on("request", (request) => {
        if (isExternal(request.url())) asked.push(request.url());
      });
      context.on("response", (response) => {
        if (isExternal(response.url())) answered.push(response.url());
      });
      await provide(asked);
      expect(answered, "no other site answers").toStrictEqual([]);
    },
    { auto: true },
  ],
});

// Needs the service workers blocked: see the first test that uses it.
async function cutCodeWith(page: Page, mark: string): Promise<string[]> {
  const cutUrls: string[] = [];
  await page.route(
    ({ pathname }) => pathname.startsWith("/_next/static/") && pathname.endsWith(".js"),
    async (route) => {
      const response = await route.fetch();
      const body = await response.text();
      if (!body.includes(mark)) return route.fulfill({ response, body });
      cutUrls.push(route.request().url());
      return route.abort();
    },
  );
  return cutUrls;
}

const panelOf = (page: Page) => page.getByRole("region", { name: "Reproductor y puntos" });

type Box = NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>;

const boxOf = async (element: Locator): Promise<Box> => (await element.boundingBox())!;

// The app measures in whole pixels.
const ROUNDING_PX = 1;

async function expectApart(...elements: Locator[]) {
  const boxes = await Promise.all(elements.map(boxOf));
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      expect(
        Math.min(overlapX, overlapY),
        `${JSON.stringify(a)} is apart from ${JSON.stringify(b)}`,
      ).toBeLessThanOrEqual(ROUNDING_PX);
    }),
  );
}

const isInside = (inner: Box, outer: Box) =>
  inner.x >= outer.x - ROUNDING_PX &&
  inner.y >= outer.y - ROUNDING_PX &&
  inner.x + inner.width <= outer.x + outer.width + ROUNDING_PX &&
  inner.y + inner.height <= outer.y + outer.height + ROUNDING_PX;

const mapPartsOf = (page: Page) => ({
  header: page.getByRole("banner"),
  panel: panelOf(page),
  centerOnMe: button(page, "Centrar en mí"),
  zoom: page.locator(".leaflet-control-zoom"),
  attribution: page.locator("[data-map-credits]"),
});

// Where the header ends and the panel begins.
async function freeMapOf(page: Page) {
  const { header, panel } = mapPartsOf(page);
  const { y, height } = await boxOf(header);
  const top = y + height;
  return { x: 0, y: top, width: page.viewportSize()!.width, height: (await boxOf(panel)).y - top };
}

// The one of the point that the panel names.
const namedMarkerOf = (page: Page) => page.locator(".leaflet-marker-icon [data-highlighted]");

// The whole way there: the map moves for a quarter of a second.
const expectNamedPointInSight = (page: Page) =>
  expect
    .poll(async () => isInside(await boxOf(namedMarkerOf(page)), await freeMapOf(page)), {
      message: "the named point is between the header and the panel",
    })
    .toBe(true);

const expectPersonInMiddle = (page: Page) =>
  expect
    .poll(async () => {
      const person = await boxOf(page.locator(".leaflet-container path.stroke-surface"));
      const free = await freeMapOf(page);
      return Math.abs(person.y + person.height / 2 - (free.y + free.height / 2));
    })
    .toBeLessThanOrEqual(2);

const markersOf = (page: Page) => page.locator(".leaflet-marker-icon");

// Until its animation ends: the map only changes then, and before that it ignores a drag.
async function zoomIn(page: Page) {
  const gap = async () => {
    const [one, two] = [markersOf(page).nth(0), markersOf(page).nth(1)];
    return Math.abs((await boxOf(two)).x - (await boxOf(one)).x);
  };
  const before = await gap();
  await button(page, "Acercar").click();
  await expect
    .poll(async () => Math.abs((await gap()) - 2 * before), { message: "the zoom ends" })
    .toBeLessThanOrEqual(2);
  await expect(page.locator(".leaflet-map-pane")).not.toHaveClass(/leaflet-zoom-anim/);
}

async function dragMap(page: Page, byX: number) {
  const { y, width, height } = await freeMapOf(page);
  const [startX, middleY] = [width / 2, y + height / 2];
  await page.mouse.move(startX, middleY);
  await page.mouse.down();
  await page.mouse.move(startX + byX, middleY, { steps: 8 });
  await page.mouse.up();
}

// A tour with six points. Without an answer the audio goes on loading, with its buttons in sight.
// Needs the service workers blocked, or `page.route` does not see every request.
async function startLongTour(page: Page, heardIds: string[] = []) {
  const slug = "barcos-y-naufragios";
  await page.route(`**/audio/${slug}/**`, () => {});
  await openPreparation(page, slug);
  if (heardIds.length === 0) {
    await button(page, "Empezar").click();
    return;
  }
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [`audioguia:progress:v1:${slug}`, JSON.stringify({ heardIds })],
  );
  await page.reload();
  await button(page, "Continuar").click();
}

// With the wheel and by its boxes: a click would first bring the button into sight by itself.
async function expectToReachLastPoint(page: Page) {
  const list = page.locator("#puntos-del-panel");
  // The end of what scrolls is the debug panel. With the list cut, only the button could be reached.
  const lastOnes = [listenButton(page, THREE), page.getByText("Debug", { exact: true })];
  const { x, y, width } = await boxOf(list);
  await page.mouse.move(x + width / 2, y + 40);
  await expect(async () => {
    await page.mouse.wheel(0, 150);
    for (const element of lastOnes) {
      const box = await boxOf(element);
      expect(isInside(box, await boxOf(list)), "inside the list").toBe(true);
      expect(isInside(box, await boxOf(panelOf(page))), "inside the panel").toBe(true);
    }
  }).toPass({ timeout: 15_000 });
}

// By its outline: a straight line has no height, and Playwright could take it as hidden. Leaflet
// writes only "M0 0" when there is nothing to draw.
const expectPathOnMap = (page: Page) =>
  expect(page.locator(".leaflet-container path.stroke-channel")).toHaveAttribute(
    "d",
    /^M-?[\d.]+ -?[\d.]+L/,
  );

test("the page of the tour draws the path between the points", async ({ page }) => {
  await page.goto("/recorridos/dev-test");
  await expectPathOnMap(page);
});

test("walks the three points, with a reload without connection in the middle", async ({
  browserName,
  page,
  walk,
  externalUrls,
}) => {
  test.setTimeout(90_000);
  await openPreparation(page);
  await download(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await expectPathOnMap(page);
  await openPoints(page);

  await test.step("two readings with an accuracy of 80 m start nothing", async () => {
    await walk.move(northOf(ONE, 10, 80));
    await walk.move(northOf(ONE, 12, 80));
    expect(walk.asked()).toStrictEqual([]);
  });

  await test.step("a jump of the GPS starts nothing", async () => {
    await walk.move(northOf(ONE, 8));
    expect(walk.asked()).toStrictEqual([]);
    await walk.move(northOf(ONE, 250));
    expect(walk.asked()).toStrictEqual([]);
  });

  await test.step("the second reading in a row inside the radius starts the point", async () => {
    await walk.move(northOf(ONE, 20));
    expect(walk.asked()).toStrictEqual([]);
    await walk.move(northOf(ONE, 15));
    expect(walk.asked()).toStrictEqual([ONE.id]);
    await walk.expectSounding(ONE);
    await expect(pointItem(page, ONE)).toContainText("Sonando");
  });

  await test.step("arriving while another one sounds waits for its end", async () => {
    await walk.move(northOf(TWO, 20));
    await walk.move(northOf(TWO, 10));
    await expect(pointItem(page, TWO)).toContainText("Pendiente");
    expect(walk.asked()).toStrictEqual([ONE.id]);

    await walk.expectSounding(TWO, 30_000);
    expect(walk.asked()).toStrictEqual([ONE.id, TWO.id]);
    const [ended] = walk.audioEvents("ended", ONE);
    expect(ended?.time, "the first one sounds until its end").toBeGreaterThan(
      AUDIO_DURATION_S - 1,
    );
  });

  const files = await test.step("without connection, the page reloads and continues", async () => {
    await goOffline(page);
    const answers = followFiles(page);
    await reloadFromSavedCopy(page);
    await expect(page.getByText("Escuchaste 2 de 3 puntos.")).toBeVisible();
    await button(page, "Continuar").click();
    await expectPathOnMap(page);
    await openPoints(page);
    return answers;
  });

  await test.step("a point already heard does not start again", async () => {
    await walk.waitForFix(northOf(TWO, 10));
    expect
      .soft(walk.plays(), "Continuar unlocks the audio inside the tap")
      .toMatchObject([{ file: "silence", isInsideClick: true }]);
    await expect(pointItem(page, ONE)).toContainText("Ya sonó");
    await walk.move(northOf(TWO, 14));
    expect(walk.asked()).toStrictEqual([]);
  });

  await test.step("the next point sounds without connection", async () => {
    await walk.move(northOf(THREE, 20));
    await walk.move(northOf(THREE, 10));
    await walk.expectSounding(THREE);
    expect(walk.asked()).toStrictEqual([THREE.id]);
    await expect(pointItem(page, THREE)).toContainText("Sonando");
    expectFromWorker(files, `/audio/dev-test/${THREE.id}.`);
  });

  // If the map stopped asking for its background, that no other site answers would prove nothing.
  // Without WebGL it asks for nothing, and WebKit may not have it here.
  const hasWebGl = await page.evaluate(
    () => document.createElement("canvas").getContext("webgl2") !== null,
  );
  if (browserName === "chromium") expect(hasWebGl, "this browser has WebGL").toBe(true);
  expect(externalUrls.some((url) => url.startsWith(MAP_SERVER))).toBe(hasWebGl);
});

test("Empezar unlocks the audio that later sounds by itself", async ({
  browserName,
  context,
  page,
  walk,
}) => {
  // From here on nothing may ask the page: Playwright does it as if the person had tapped.
  await context.addInitScript((prefix) => {
    let hadActivation: boolean | null = null;
    const report = (entry: WalkEntry) => console.debug(prefix + JSON.stringify(entry));
    setInterval(() => {
      const hasActivation = navigator.userActivation.isActive;
      if (hasActivation === hadActivation) return;
      hadActivation = hasActivation;
      report({ kind: "activation", hasActivation });
      if (hasActivation) return;
      // One that was never played inside a tap, to know if this browser asks for the tap.
      new Audio("/audio/none.wav").play().then(
        () => report({ kind: "locked-audio", result: "played" }),
        (error: Error) => report({ kind: "locked-audio", result: error.name }),
      );
    }, 100);
  }, REPORT_PREFIX);
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);

  const unlockedAt = () => walk.current().findIndex(({ kind }) => kind === "play");
  const lockedAudioAfterTap = () =>
    walk
      .current()
      .slice(unlockedAt())
      .find((entry) => entry.kind === "locked-audio")?.result;
  await expect
    .poll(lockedAudioAfterTap, { message: "the tap expires", timeout: 20_000 })
    .toBeDefined();

  await walk.move(northOf(ONE, 20));
  await walk.move(northOf(ONE, 10));
  await walk.expectSounding(ONE);

  const [unlock, arrival] = walk.plays();
  expect(unlock).toMatchObject({ file: "silence", isInsideClick: true });
  expect(arrival).toMatchObject({ isInsideClick: false, hasActivation: false });
  // Not in WebKit: it also refuses this one, but plays the one of the app even without the unlock.
  if (browserName === "chromium") expect(lockedAudioAfterTap()).toBe("NotAllowedError");
});

test("Empezar de nuevo forgets the points already heard", async ({ page, walk }) => {
  await openPreparation(page);
  await button(page, "Empezar").click();
  await openPoints(page);
  await listenButton(page, ONE).click();
  await walk.expectSounding(ONE);
  // The same button of the list stops it and goes on.
  await button(page, `Pausar ${ONE.title}`).click();
  await button(page, `Seguir ${ONE.title}`).click();
  await expect(button(page, `Pausar ${ONE.title}`)).toBeVisible();

  await page.reload();
  await expect(button(page, "Continuar")).toBeEnabled();
  await expect(button(page, "Empezar")).toHaveCount(0);
  await button(page, "Empezar de nuevo").click();
  await walk.waitForFix(FAR_AWAY);
  expect(walk.asked()).toStrictEqual([]);
  await openPoints(page);
  await expect(pointItem(page, ONE)).toBeVisible();
  await expect(pointItem(page, ONE), "the walk starts with nothing heard").not.toContainText(
    "Ya sonó",
  );

  await page.reload();
  await expect(button(page, "Empezar")).toBeEnabled();
  await expect(button(page, "Continuar")).toHaveCount(0);
  await expect(button(page, "Empezar de nuevo")).toHaveCount(0);
});

test("the panel opens with the keyboard and dragging, and closed it hides the list", async ({
  page,
  walk,
}) => {
  // The panel changes at once, so it is still when the mouse takes it.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await expect(page.getByText("300 m · Suena al llegar", { exact: true })).toBeVisible();

  const canFocusList = () =>
    page.getByLabel(`Escuchar ${ONE.title}`, { exact: true }).evaluate((element) => {
      (element as HTMLElement).focus();
      return document.activeElement === element;
    });
  expect(await canFocusList(), "closed, the list takes no focus").toBe(false);

  await button(page, "Ver los puntos").press("Enter");
  await expect(button(page, "Ocultar los puntos")).toBeFocused();
  await expect(page.getByText("300 m · Suena al llegar", { exact: true })).toBeVisible();
  expect(await canFocusList()).toBe(true);
  await button(page, "Ocultar los puntos").press("Enter");
  expect(await canFocusList()).toBe(false);

  const dragFrom = async (name: string, downPx: number) => {
    const box = (await button(page, name).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + downPx, { steps: 5 });
    await page.mouse.up();
  };
  await dragFrom("Ver los puntos", -200);
  await expect(button(page, "Ocultar los puntos")).toBeVisible();
  expect(await canFocusList()).toBe(true);
  await dragFrom("Ocultar los puntos", 200);
  await expect(button(page, "Ver los puntos")).toBeVisible();
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 390, height: 664 },
  { width: 375, height: 667 },
  { width: 375, height: 553 },
]) {
  test.describe(() => {
    test.use({ viewport });

    test(`the panel leaves the map in sight at ${viewport.width} x ${viewport.height}`, async ({
      page,
      walk,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openPreparation(page);
      await button(page, "Empezar").click();
      await walk.waitForFix(FAR_AWAY);
      const { header, panel, centerOnMe, zoom, attribution } = mapPartsOf(page);

      const expectMapInSight = async () => {
        for (const element of [centerOnMe, zoom, attribution]) {
          await expect(element).toBeInViewport({ ratio: 0.99 });
        }
        await expectApart(header, panel, centerOnMe, zoom, attribution);
      };

      await test.step("compact", async () => {
        await expect(centerOnMe).toBeVisible();
        expect((await boxOf(panel)).height).toBeLessThanOrEqual(120);
        for (const name of ["Ver los puntos", "Escuchar ahora"]) {
          const { width, height } = await boxOf(button(page, name));
          expect(Math.min(width, height), name).toBeGreaterThanOrEqual(48);
        }
        expect((await boxOf(header)).height).toBeCloseTo(44);
        await expectMapInSight();
        for (const marker of await markersOf(page).all()) {
          await expectApart(header, panel, marker);
        }
        await centerOnMe.click();
        await expectPersonInMiddle(page);
      });

      await test.step("open", async () => {
        await openPoints(page);
        await expect(expectMapInSight).toPass({ timeout: 10_000 });
        await expectPersonInMiddle(page);
        for (const element of [
          centerOnMe,
          button(page, "Acercar"),
          button(page, "Alejar"),
          page.getByRole("link", { name: "Volver al recorrido", exact: true }),
          listenButton(page, ONE),
        ]) {
          const { width, height } = await boxOf(element);
          expect(Math.min(width, height), String(element)).toBeGreaterThanOrEqual(44);
        }
      });
    });

    test(`the row of the panel does not change when it opens at ${viewport.width} x ${viewport.height}`, async ({
      page,
      walk,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openPreparation(page);
      await button(page, "Empezar").click();
      await walk.waitForFix(FAR_AWAY);

      const placesInPanel = async (names: string[]) => {
        const panelTop = (await boxOf(panelOf(page))).y;
        const title = page.getByRole("heading", { name: ONE.title, level: 2 });
        const places: number[] = [];
        for (const element of [title, ...names.map((name) => button(page, name))]) {
          const { x, y, width, height } = await boxOf(element);
          places.push(...[x, y - panelTop, width, height].map(Math.round));
        }
        return places;
      };
      const expectSame = async (...names: string[]) => {
        const compact = await placesInPanel(names);
        await openPoints(page);
        expect(await placesInPanel(names)).toStrictEqual(compact);
        await closePoints(page);
      };
      await expectSame("Escuchar ahora");
      await button(page, "Escuchar ahora").click();
      await walk.expectSounding(ONE);
      await expectSame("Pausar", "Adelantar 15 segundos");
    });
  });
}

test("Centrar en mí follows the person until the map is moved by hand", async ({ page, walk }) => {
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  const { centerOnMe } = mapPartsOf(page);
  const expectPressed = (isPressed: boolean) =>
    expect(centerOnMe).toHaveAttribute("aria-pressed", String(isPressed));

  await expectPressed(false);
  await centerOnMe.click();
  await expectPersonInMiddle(page);
  await expectPressed(true);

  await walk.move(northOf(ONE, 200));
  await expectPersonInMiddle(page);
  await zoomIn(page);
  await expectPersonInMiddle(page);
  await expectPressed(true);

  await dragMap(page, 120);
  await expectPressed(false);
  await openPoints(page);
  await closePoints(page);
  await expectPressed(false);
  await centerOnMe.click();
  await expectPressed(true);
});

test("a reading of the GPS in the middle of a zoom loses neither the zoom nor the person", async ({
  page,
  walk,
}) => {
  await page.addInitScript(() => {
    const watchPosition = Geolocation.prototype.watchPosition;
    Geolocation.prototype.watchPosition = function (onFix, ...others) {
      window.addEventListener("fix-of-the-test", (event) => {
        const coords = (event as CustomEvent<object>).detail;
        onFix({ coords, timestamp: Date.now() } as GeolocationPosition);
      });
      return watchPosition.call(this, onFix, ...others);
    };
  });
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await button(page, "Centrar en mí").click();
  await expectPersonInMiddle(page);

  // From inside the page, because the animation lasts a quarter of a second.
  await page.evaluate(
    ({ latitude, longitude }) => {
      const pane = document.querySelector(".leaflet-map-pane")!;
      const observer = new MutationObserver(() => {
        if (!pane.classList.contains("leaflet-zoom-anim")) return;
        observer.disconnect();
        const detail = { latitude, longitude, accuracy: 5 };
        window.dispatchEvent(new CustomEvent("fix-of-the-test", { detail }));
        document.body.dataset.sentFix = "";
      });
      observer.observe(pane, { attributeFilter: ["class"] });
    },
    { latitude: northOf(ONE, 200).lat, longitude: ONE.lng },
  );
  await zoomIn(page);
  await expect(page.locator("body[data-sent-fix]"), "it arrived during the zoom").toHaveCount(1);
  await expect(page.getByText("200 m · Suena al llegar", { exact: true })).toBeVisible();
  await expectPersonInMiddle(page);
  await expect(button(page, "Centrar en mí")).toHaveAttribute("aria-pressed", "true");
});

test("only a drag, a pinch or the arrow keys take the map from the tour", async ({ page, walk }) => {
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);

  await test.step("after the zoom, the open panel leaves its point in sight", async () => {
    await zoomIn(page);
    await zoomIn(page);
    await expect(namedMarkerOf(page)).not.toBeInViewport();
    await openPoints(page);
    await expectNamedPointInSight(page);
    await closePoints(page);
  });

  await test.step("after the focus and the popup of another point, too", async () => {
    const other = markersOf(page).nth(2);
    await other.focus();
    await expect(other).toBeInViewport({ ratio: 0.9 });
    await expect(namedMarkerOf(page)).not.toBeInViewport();
    await other.press("Enter");
    await expect(page.locator(".leaflet-popup")).toBeVisible();
    await openPoints(page);
    await expectNamedPointInSight(page);
    await closePoints(page);
  });

  await test.step("after the arrow keys, the map stays where it was left", async () => {
    const map = page.locator(".leaflet-container");
    await map.focus();
    await expect(async () => {
      await map.press("ArrowRight");
      await expect(namedMarkerOf(page)).not.toBeInViewport({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
    await openPoints(page);
    // Longer than what a move of the map lasts.
    await page.waitForTimeout(500);
    await expect(namedMarkerOf(page)).not.toBeInViewport();
  });
});

for (const viewport of [
  { width: 375, height: 553 },
  { width: 375, height: 667 },
  { width: 667, height: 375 },
]) {
  test.describe(() => {
    test.use({ viewport });

    test(`the whole open list can be reached at ${viewport.width} x ${viewport.height}`, async ({
      page,
      walk,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openPreparation(page);
      await button(page, "Empezar").click();
      await walk.waitForFix(FAR_AWAY);
      const mapButtons = [
        button(page, "Centrar en mí"),
        page.locator(".leaflet-control-zoom"),
      ];
      const attribution = page.locator("[data-map-credits]");
      for (const element of mapButtons) await expect(element).toBeVisible();

      await openPoints(page);
      await expectToReachLastPoint(page);
      await closePoints(page);

      await test.step("paused without an audio, with one more button", async () => {
        await button(page, "Escuchar ahora").click();
        await walk.expectSounding(ONE);
        await button(page, "Pausar").click();
        await expect(button(page, "Seguir")).toBeVisible();
        await button(page, "Adelantar 15 segundos").click();
        await button(page, "Adelantar 15 segundos").click();
        await expect(button(page, "Escuchar ahora")).toBeVisible();
        await expect(button(page, "Seguir")).toBeVisible();
        await openPoints(page);
        // Without room for all of them, none shows by halves.
        const areShown = viewport.height > 500;
        for (const element of mapButtons) await expect(element).toBeVisible({ visible: areShown });
        await expect(attribution).toBeVisible();
        await expect(attribution).toBeInViewport({ ratio: 0.99 });
        await expectApart(
          page.getByRole("banner"),
          panelOf(page),
          attribution,
          ...(areShown ? mapButtons : []),
        );
        await expectToReachLastPoint(page);
        await closePoints(page);
        for (const element of mapButtons) await expect(element).toBeVisible();
      });
    });
  });
}

test("the credits of the map fold into a button that opens them again", async ({ page }) => {
  await openPreparation(page);
  await button(page, "Empezar").click();
  const credits = page.locator("[data-map-credits]");
  const license = credits.getByRole("link", { name: "© OpenStreetMap" });
  const toggle = button(page, "Créditos del mapa");
  await expect(license).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(license).toBeHidden({ timeout: 10_000 });

  await toggle.click();
  await expect(license).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  await expect(license).toBeInViewport({ ratio: 0.99 });
  await toggle.click();
  await expect(license).toBeHidden();
});

test("a notice out of sight does not take the focus", async ({ browserName, page, walk }) => {
  // The audios of the download wait until the walk has started, and then they fail.
  await page.addInitScript(() => {
    const originalFetch = window.fetch;
    let isFailing = false;
    window.addEventListener("fail-download", () => {
      isFailing = true;
    });
    window.fetch = async (input, init) => {
      if (!String(input).includes("/audio/")) return originalFetch(input, init);
      while (!isFailing) await new Promise((resolve) => setTimeout(resolve, 50));
      throw new TypeError("Refused by the test");
    };
  });
  await openPreparation(page);
  await button(page, "Descargar").click();
  await expect(page.getByText("Descargando el recorrido.")).toBeVisible();
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await page.evaluate(() => window.dispatchEvent(new Event("fail-download")));
  await expect(page.getByText("La descarga no se completó")).toBeVisible();

  const close = page.getByLabel("Cerrar el aviso de la descarga", { exact: true });
  const namesWithTab = async () => {
    const names: string[] = [];
    // More than what there is to go through: it goes around the page.
    for (let count = 0; count < 40; count += 1) {
      await page.keyboard.press("Tab");
      names.push(
        await page.evaluate(() => {
          const { activeElement } = document;
          return activeElement?.getAttribute("aria-label") ?? activeElement?.textContent ?? "";
        }),
      );
    }
    return names;
  };
  const canTakeFocus = () =>
    close.evaluate((element) => {
      (element as HTMLElement).focus();
      return document.activeElement === element;
    });

  // WebKit may skip the buttons with the tabulator, by a preference of the system.
  if (browserName === "chromium") {
    expect(await namesWithTab(), "compact").toContain("Cerrar el aviso de la descarga");
  }
  expect(await canTakeFocus(), "compact").toBe(true);
  await openPoints(page);
  expect(await namesWithTab(), "open").not.toContain("Cerrar el aviso de la descarga");
  expect(await canTakeFocus(), "open").toBe(false);
  await closePoints(page);
  expect(await canTakeFocus(), "compact again").toBe(true);
});

test("neither an arrival nor the end of an audio opens or closes the panel", async ({
  page,
  walk,
}) => {
  // The panel opens at once, so its buttons are still when they are measured.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);

  const placeOf = async (name: string) => {
    const { x, y, width, height } = await boxOf(button(page, name));
    return [x, y, width, height].map(Math.round);
  };
  const listenToTheEnd = async (point: typeof ONE | typeof TWO, toggle: string) => {
    const mainPlace = await placeOf("Escuchar ahora");
    await walk.move(northOf(point, 20));
    await walk.move(northOf(point, 10));
    await walk.expectSounding(point);
    await expect(page.getByRole("heading", { name: point.title, level: 2 })).toBeVisible();
    await expect(button(page, "Pausar")).toBeVisible();
    await expect(button(page, toggle), "after the arrival").toBeVisible();
    expect(await placeOf("Pausar"), "the main button does not move").toStrictEqual(mainPlace);
    // With the keyboard: WebKit may not focus a button with the mouse.
    await button(page, "Adelantar 15 segundos").press("Enter");
    await expect.poll(() => walk.audioEvents("ended", point).length).toBeGreaterThan(0);
    await expect(button(page, "Escuchar ahora")).toBeVisible();
    await expect(button(page, toggle), "after the end").toBeVisible();
    expect(await placeOf("Escuchar ahora"), "nor at the end").toStrictEqual(mainPlace);
    // The pressed button is gone, and the focus goes to the one that opens the panel.
    await expect(button(page, toggle)).toBeFocused();
  };
  await listenToTheEnd(ONE, "Ver los puntos");
  await openPoints(page);
  await listenToTheEnd(TWO, "Ocultar los puntos");
});

test("moving through a paused audio does not play it, and its end ends the point", async ({
  page,
  walk,
}) => {
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await button(page, "Escuchar ahora").click();
  await walk.expectSounding(ONE);
  await button(page, "Pausar").click();
  await expect(button(page, "Seguir")).toBeVisible();
  await expect.poll(() => walk.audioEvents("pause", ONE).length).toBeGreaterThan(0);
  const playingCount = walk.audioEvents("playing", ONE).length;
  // The bar and going back are only in the open panel.
  await openPoints(page);

  const position = async () => Number(await page.getByRole("slider").inputValue());
  await button(page, "Adelantar 15 segundos").click();
  await expect.poll(position).toBeGreaterThanOrEqual(15);
  await button(page, "Retroceder 15 segundos").click();
  await button(page, "Retroceder 15 segundos").click();
  await expect.poll(position).toBe(0);
  await page.getByRole("slider").fill("10");
  await expect.poll(position).toBe(10);
  await expect(button(page, "Seguir")).toBeVisible();

  await button(page, "Adelantar 15 segundos").click();
  await expect(page.getByRole("heading", { name: TWO.title, level: 2 })).toBeVisible();
  await closePoints(page);
  await expect(page.getByText("Recorrido en pausa:")).toBeVisible();
  await openPoints(page);
  await expect(pointItem(page, ONE)).toContainText("Ya sonó");
  expect(walk.audioEvents("playing", ONE)).toHaveLength(playingCount);
  expect(walk.asked()).toStrictEqual([ONE.id]);
});

test("dragging the bar moves the audio only when it is released", async ({ page, walk }) => {
  // The panel opens at once, so the bar is still when it is measured.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await button(page, "Escuchar ahora").click();
  await walk.expectSounding(ONE);
  await openPoints(page);
  const bar = page.getByRole("slider");
  const position = async () => Number(await bar.inputValue());
  const box = (await bar.boundingBox())!;
  const moveTo = (part: number) =>
    page.mouse.move(box.x + box.width * part, box.y + box.height / 2, { steps: 4 });

  await test.step("going over the end and back does not end the point", async () => {
    await button(page, "Pausar").click();
    await expect(button(page, "Seguir")).toBeVisible();
    await moveTo(0.25);
    await page.mouse.down();
    await moveTo(1);
    await expect.poll(position).toBe(AUDIO_DURATION_S);
    await moveTo(0.5);
    await page.mouse.up();
    await expect.poll(position).toBeGreaterThan(7);
    expect(await position()).toBeLessThan(13);
    await expect(page.getByRole("heading", { name: ONE.title, level: 2 })).toBeVisible();
    expect(walk.audioEvents("ended", ONE)).toHaveLength(0);
  });

  await test.step("a drag that began in a point does not move the next one", async () => {
    await button(page, "Seguir").click();
    await walk.move(northOf(TWO, 20));
    await walk.move(northOf(TWO, 10));
    await moveTo(0.6);
    await page.mouse.down();
    await moveTo(0.7);
    await walk.expectSounding(TWO, 20_000);
    await moveTo(0.9);
    await page.mouse.up();
    const [start] = walk.audioEvents("playing", TWO);
    const seen = walk.audioEvents("timeupdate", TWO).length;
    await expect.poll(() => walk.audioEvents("timeupdate", TWO).length).toBeGreaterThan(seen + 1);
    expect(start.time).toBeLessThan(1);
    expect(walk.audioEvents("timeupdate", TWO).at(-1)!.time, "it goes on alone").toBeLessThan(10);
  });
});

test.describe(() => {
  // With one, `page.route` does not see every request, and it could answer with a saved copy.
  test.use({ serviceWorkers: "block" });

  test("a long title is read whole in the compact panel", async ({ page }) => {
    await startLongTour(page, [
      "01-towora",
      "02-saint-christopher",
      "03-plaza-25-de-mayo",
      "04-casa-de-gobierno",
      "05-museo-del-fin-del-mundo",
    ]);

    const title = panelOf(page).getByRole("heading", {
      name: "Monumento al rastreador Fournier",
      level: 2,
    });
    const expectWhole = async () => {
      await expect(title).toBeVisible();
      const hiddenPx = await title.evaluate(
        ({ scrollHeight, clientHeight }) => scrollHeight - clientHeight,
      );
      expect(hiddenPx, "nothing of the title is cut").toBeLessThanOrEqual(ROUNDING_PX);
      const titleBox = await boxOf(title);
      expect(titleBox.height, "it takes two lines").toBeGreaterThan(40);
      const detailBox = await boxOf(title.locator("xpath=following-sibling::p"));
      const toggleBox = await boxOf(button(page, "Ver los puntos"));
      expect(isInside(titleBox, toggleBox), "the title opens the panel").toBe(true);
      expect(isInside(detailBox, toggleBox), "the line under it too").toBe(true);
      expect((await boxOf(panelOf(page))).height).toBeLessThanOrEqual(120);
    };
    await expectWhole();
    await button(page, "Escuchar ahora").click();
    await expect(button(page, "Pausar")).toBeVisible();
    await expect(button(page, "Adelantar 15 segundos")).toBeVisible();
    await expectWhole();
  });

  test("a long title of the tour is cut in the header, which keeps its height", async ({ page }) => {
    await openPreparation(page);
    await button(page, "Empezar").click();
    const header = page.getByRole("banner");
    const longTitle = "Barcos, naufragios y faros de la costa de Ushuaia y del canal Beagle";
    const isCut = await header.getByRole("heading", { level: 1 }).evaluate((element, text) => {
      element.textContent = text;
      return element.scrollWidth > element.clientWidth;
    }, longTitle);
    expect(isCut).toBe(true);
    await expect(header.getByRole("heading", { name: longTitle, exact: true })).toBeVisible();
    const headerBox = await boxOf(header);
    expect(headerBox.height).toBeCloseTo(44);
    expect(isInside(await boxOf(header.getByText("1 de 3")), headerBox)).toBe(true);
  });

  for (const viewport of [
    { width: 390, height: 844 },
    { width: 390, height: 664 },
    { width: 375, height: 667 },
    { width: 375, height: 553 },
    { width: 667, height: 375 },
  ]) {
    test.describe(() => {
      test.use({ viewport });

      test(`the open panel leaves its point in sight at ${viewport.width} x ${viewport.height}`, async ({
        page,
      }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await startLongTour(page);
        await expect(namedMarkerOf(page)).toBeVisible();
        await expectNamedPointInSight(page);
        await openPoints(page);
        await expectNamedPointInSight(page);
        await closePoints(page);

        await test.step("moved by hand, the map stays where it was left", async () => {
          for (let count = 0; count < 3; count += 1) await dragMap(page, 10 - viewport.width / 2);
          await expect(namedMarkerOf(page)).not.toBeInViewport();
          await openPoints(page);
          // Longer than what a move of the map lasts.
          await page.waitForTimeout(500);
          await expect(namedMarkerOf(page)).not.toBeInViewport();
        });
      });
    });
  }

  test.describe(() => {
    test.use({ viewport: { width: 390, height: 664 } });

    test("four points of a long tour are seen whole at 390 x 664", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await startLongTour(page);
      const items = page.locator("#puntos-del-panel ol").first().locator("> li");
      const expectFourWhole = async () => {
        const listBox = await boxOf(page.locator("#puntos-del-panel"));
        await expect(items).toHaveCount(6);
        for (let i = 0; i < 4; i += 1) {
          expect(isInside(await boxOf(items.nth(i)), listBox), `point ${i + 1}`).toBe(true);
        }
      };
      await openPoints(page);
      await expectFourWhole();
      await button(page, "Escuchar ahora").click();
      await expect(page.getByRole("slider")).toBeVisible();
      await expectFourWhole();
    });
  });

  test("without the code of the map, the tour is walked from the panel", async ({ page, walk }) => {
    // Only Leaflet writes this class.
    const cutUrls = await cutCodeWith(page, "leaflet-container");
    await openPreparation(page);
    await button(page, "Empezar").click();
    await expect(page.getByText("No se pudo cargar el mapa.")).toBeVisible();
    expect(cutUrls.length, "the code of the map was cut").toBeGreaterThan(0);

    await openPoints(page);
    await listenButton(page, ONE).click();
    await walk.expectSounding(ONE);
    await expect(pointItem(page, ONE)).toContainText("Sonando");
  });

  const BACKGROUND_FAILURES: { name: string; prepare: (page: Page) => Promise<unknown> }[] = [
    { name: "the server of the map", prepare: async () => {} },
    // Only MapLibre writes this class.
    { name: "the code of MapLibre", prepare: (page) => cutCodeWith(page, "maplibregl-canvas") },
    {
      name: "WebGL",
      prepare: (page) =>
        page.addInitScript(() => {
          HTMLCanvasElement.prototype.getContext = () => null;
        }),
    },
  ];
  for (const { name, prepare } of BACKGROUND_FAILURES) {
    test(`without ${name}, the points, the position and the audio go on`, async ({
      page,
      walk,
      externalUrls,
    }) => {
      const pageErrors: string[] = [];
      const warnings: string[] = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      page.on("console", (message) => {
        if (message.text().startsWith("The map has no background")) warnings.push(message.text());
      });
      const asksToMapServer = () =>
        externalUrls.filter((url) => url.startsWith(MAP_SERVER)).length;
      const expectFailures = (count: number) =>
        expect
          .poll(() => warnings.length + asksToMapServer(), { message: "one for each map" })
          .toBe(count);
      await prepare(page);

      // The home page has no map. The other two screens do, and each one tries once.
      await page.goto("/");
      const hasWebGl = await page.evaluate(
        () => document.createElement("canvas").getContext("webgl2") !== null,
      );
      await page.locator('a[href="/recorridos/dev-test"]').click();
      await expectFailures(1);
      await page.getByRole("link", { name: "Hacer el recorrido", exact: true }).click();
      await button(page, "Empezar").click();
      // Before the location moves anything: a map that moves tries again after a few seconds.
      await expectFailures(2);
      await walk.waitForFix(FAR_AWAY);
      const isServerDown = name === "the server of the map" && hasWebGl;
      const layer = page.locator(".leaflet-gl-layer");
      await expect(layer).toHaveCount(isServerDown ? 1 : 0);
      // It would cover the map with the color of the land.
      if (isServerDown) await expect(layer).toBeHidden();

      const markers = page.locator(".leaflet-marker-icon");
      await expect(markers).toHaveCount(3);
      for (const marker of await markers.all()) await expect(marker).toBeVisible();
      await button(page, "Centrar en mí").click();
      await expect(page.locator(".leaflet-container path.stroke-surface")).toBeVisible();

      await openPoints(page);
      await listenButton(page, ONE).click();
      await walk.expectSounding(ONE);

      // Each map warns once: one mounted again, by the location or the panel, would warn too.
      if (name !== "the server of the map") expect(warnings).toHaveLength(2);
      if (name === "WebGL") {
        expect(asksToMapServer(), "without WebGL it asks for nothing").toBe(0);
      } else if (hasWebGl) {
        const asksBefore = asksToMapServer();
        await page.unrouteAll();
        await page.evaluate(() => window.dispatchEvent(new Event("online")));
        await expect
          .poll(asksToMapServer, { message: "it tries again by itself", timeout: 15_000 })
          .toBeGreaterThan(asksBefore);
      }
      expect(pageErrors).toStrictEqual([]);
    });
  }
});

test.describe(() => {
  test.use({ permissions: [], viewport: { width: 375, height: 667 } });

  test("the open panel stays over the notices of the map", async ({ page }) => {
    await openPreparation(page);
    await button(page, "Empezar").click();
    const notice = page.getByText("No tenemos permiso para usar tu ubicación.");
    await expect(notice).toBeVisible();
    await expectApart(notice, panelOf(page), page.locator(".leaflet-control-zoom"));
    // Each click fails if something else would receive it.
    await openPoints(page);
    await closePoints(page);
    await openPoints(page);
  });
});

for (const viewport of [
  { width: 375, height: 553 },
  { width: 667, height: 375 },
]) {
  test.describe(() => {
    test.use({ viewport });

    test(`a notice moves no button at ${viewport.width} x ${viewport.height}`, async ({
      page,
      walk,
    }) => {
      await openPreparation(page);
      await button(page, "Empezar").click();
      await walk.move(northOf(ONE, 300, 20));

      // The open panel changes at once, so its buttons are still when they are measured.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const expectStill = async (name: string) => {
        const top = async () => (await button(page, name).boundingBox())!.y;
        const notice = page.getByText("GPS poco preciso");
        const before = await top();
        await walk.move(northOf(ONE, 300, 60));
        await expect(notice).toBeVisible();
        expect(await top(), "with the notice").toBe(before);
        await walk.move(northOf(ONE, 300, 20));
        await expect(notice).toBeHidden();
        expect(await top(), "without it again").toBe(before);
      };
      expect((await boxOf(panelOf(page))).height, "it does not stretch").toBeLessThanOrEqual(120);
      await expectStill("Escuchar ahora");
      await openPoints(page);
      await expectStill("Escuchar ahora");
      await expectStill(`Escuchar ${TWO.title}`);
      await closePoints(page);
      await button(page, "Escuchar ahora").click();
      await walk.expectSounding(ONE);
      await expectStill("Pausar");
    });
  });
}

test("the notices can be read whole on a phone on its side", async ({ page, walk }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await openPreparation(page);
  await button(page, "Empezar").click();
  await walk.waitForFix(FAR_AWAY);
  await button(page, "Escuchar ahora").click();
  await button(page, "Pausar").click();
  const notice = page.getByText("Recorrido en pausa:");
  await notice.scrollIntoViewIfNeeded();
  // Where the notice is, there is nothing over it.
  await expect
    .poll(() =>
      notice.evaluate((element) => {
        const { left, top, bottom } = element.getBoundingClientRect();
        return [top + 2, bottom - 2].every((y) => document.elementFromPoint(left + 20, y) === element);
      }),
    )
    .toBe(true);
});

test("without connection, the worker answers every file of the page", async ({ page }) => {
  await openPreparation(page);
  await download(page);
  await goOffline(page);
  const { newPage, files } = await openSavedCopy(page);
  await expect(readyNotice(newPage)).toBeVisible();
  // The code of the map loads apart, and nothing in the page names it.
  await button(newPage, "Empezar").click();
  await expect(newPage.locator(".leaflet-container")).toBeVisible();
  expectFromWorker(files, "/_next/static/");
});

const SAVED = {
  cache: cacheNameFor("dev-test"),
  page: livePathFor("dev-test"),
  list: manifestPathFor("dev-test"),
  oldFile: "/audio/dev-test/01-uno.00000000.wav",
  oldVersion: "older-version",
};

test("a saved copy of another version is replaced by the new one", async ({ page }) => {
  await openPreparation(page);
  await download(page);
  const version = await page.locator("audio").getAttribute("data-tour-version");
  const readSaved = () =>
    page.evaluate(async (saved) => {
      const cache = await caches.open(saved.cache);
      const html = await (await cache.match(saved.page))!.text();
      const list = (await (await cache.match(saved.list))!.json()) as OfflineManifest;
      return {
        pageVersion: /data-tour-version="([^"]+)"/.exec(html)?.[1],
        listVersion: list.version,
        hasOldFile: (await cache.match(saved.oldFile)) !== undefined,
      };
    }, SAVED);
  const current = { pageVersion: version, listVersion: version, hasOldFile: false };
  expect(await readSaved()).toStrictEqual(current);

  await page.evaluate(async (saved) => {
    const cache = await caches.open(saved.cache);
    const html = await (await cache.match(saved.page))!.text();
    const list = (await (await cache.match(saved.list))!.json()) as OfflineManifest;
    const older: OfflineManifest = {
      version: saved.oldVersion,
      files: [...list.files, { url: saved.oldFile, bytes: 3 }],
    };
    const headers = { "Content-Type": "text/html; charset=utf-8" };
    const olderPage = html.replaceAll(list.version, saved.oldVersion);
    await cache.put(saved.oldFile, new Response("old"));
    await cache.put(saved.page, new Response(olderPage, { headers }));
    await cache.put(saved.list, Response.json(older));
  }, SAVED);
  expect(await readSaved()).toStrictEqual({
    pageVersion: SAVED.oldVersion,
    listVersion: SAVED.oldVersion,
    hasOldFile: true,
  });

  await page.reload();
  await expect(page.getByText("Hay una versión más nueva del recorrido.")).toBeVisible();
  await button(page, "Descargar la nueva").click();
  await expect(readyNotice(page)).toBeVisible({ timeout: 30_000 });
  expect(await readSaved()).toStrictEqual(current);

  await goOffline(page);
  await reloadFromSavedCopy(page);
  await expect(readyNotice(page)).toBeVisible();
  await expect(page.locator("audio")).toHaveAttribute("data-tour-version", version!);
});
