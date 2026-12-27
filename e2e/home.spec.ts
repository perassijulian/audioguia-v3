import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { button } from "./walk";

// From content/tours, two drafts that only the preview build shows.
const IN_USHUAIA = { slug: "dev-test", place: "Ushuaia, Argentina" };
const IN_NATALES = { slug: "dev-test-natales", place: "Puerto Natales, Chile" };

const USHUAIA = { latitude: -54.81234, longitude: -68.31234, accuracy: 3000 };
const PUERTO_NATALES = { latitude: -51.73456, longitude: -72.49876, accuracy: 3000 };
const MADRID = { latitude: 40.41678, longitude: -3.70379, accuracy: 3000 };

const group = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const card = (page: Page, { slug }: { slug: string }) =>
  page.getByRole("listitem").filter({ has: page.locator(`a[href="/recorridos/${slug}"]`) });
const cardIn = (page: Page, name: string, tour: { slug: string }) =>
  group(page, name).locator(`a[href="/recorridos/${tour.slug}"]`);
const notice = (page: Page) => page.getByRole("status");
const locateButton = (page: Page) => button(page, "Ver los que tengo cerca");

// With the map in sight, the page already answers to the taps.
async function openHome(page: Page) {
  await page.goto("/");
  await expect(page.locator(".leaflet-container")).toBeVisible();
}

const readings = (page: Page) =>
  page.evaluate(() => (window as unknown as { readings: number }).readings);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const counter = window as unknown as { readings: number };
    counter.readings = 0;
    for (const method of ["getCurrentPosition", "watchPosition"] as const) {
      const original = Geolocation.prototype[method] as (...args: unknown[]) => unknown;
      Object.defineProperty(Geolocation.prototype, method, {
        value(...args: unknown[]) {
          counter.readings += 1;
          return original.apply(this, args);
        },
      });
    }
  });
});

// With the keyboard: not every browser gives the focus to a button that is clicked.
async function tapKeepingFocus(page: Page, name: string, nameAfter: string) {
  await button(page, name).focus();
  await page.keyboard.press("Enter");
  await expect(button(page, nameAfter)).toBeFocused();
}

// The map shows the city of the tour, with the number that the tour has in the list.
async function expectOnMap(page: Page, tour: typeof IN_USHUAIA) {
  const map = group(page, `Mapa con el inicio de los recorridos en ${tour.place}`);
  const number = await card(page, tour).locator("[data-stage]").innerText();
  const title = await page.locator(`a[href="/recorridos/${tour.slug}"]`).innerText();
  const marker = map.locator(".leaflet-marker-icon").filter({ hasText: title });
  await expect(marker.locator("[data-stage]")).toHaveText(number);
}

async function expectByCity(page: Page) {
  for (const tour of [IN_USHUAIA, IN_NATALES]) {
    await expect(cardIn(page, tour.place, tour)).toBeVisible();
  }
  await expect(group(page, "Cerca tuyo")).toHaveCount(0);
  await expect(group(page, "Explorar")).toHaveCount(0);
}

test("the server gives the list by city, without the scripts", async ({ request }) => {
  const html = await (await request.get("/")).text();
  for (const { slug, place } of [IN_USHUAIA, IN_NATALES]) {
    expect(html).toContain(`href="/recorridos/${slug}"`);
    expect(html).toContain(place);
  }
  expect(html).not.toContain("Este punto no tiene audio.");
});

test.describe("in Ushuaia", () => {
  test.use({ geolocation: USHUAIA });

  test("asks for the location only after the tap, and it stays in the phone", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));

    await openHome(page);
    await expectByCity(page);
    expect(await readings(page)).toBe(0);

    await tapKeepingFocus(page, "Ver los que tengo cerca", "Ver por ciudad");
    await expect(cardIn(page, "Cerca tuyo", IN_USHUAIA)).toBeVisible();
    await expect(cardIn(page, "Explorar", IN_NATALES)).toBeVisible();
    await expect(card(page, IN_NATALES)).toContainText(IN_NATALES.place);
    await expect(notice(page)).toContainText("a menos de 150 km");
    await expectOnMap(page, IN_USHUAIA);
    expect(await readings(page)).toBe(1);

    const saved = await page.evaluate(() =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]),
    );
    for (const text of [...sent, saved]) expect(text).not.toMatch(/54\.812|68\.312/);

    await tapKeepingFocus(page, "Ver por ciudad", "Ver los que tengo cerca");
    await expectByCity(page);
  });

  test("the map shows one city at a time", async ({ page }) => {
    await openHome(page);
    for (const tour of [IN_NATALES, IN_USHUAIA]) {
      await button(page, tour.place).click();
      await expect(button(page, tour.place)).toHaveAttribute("aria-pressed", "true");
      await expectOnMap(page, tour);
    }
  });
});

test.describe("in Puerto Natales", () => {
  test.use({ geolocation: PUERTO_NATALES });

  test("the nearby tour goes first, in the list and in the map", async ({ page }) => {
    await openHome(page);
    await locateButton(page).click();
    await expect(cardIn(page, "Cerca tuyo", IN_NATALES)).toBeVisible();
    await expect(cardIn(page, "Explorar", IN_USHUAIA)).toBeVisible();
    await expectOnMap(page, IN_NATALES);
  });
});

test.describe("far from every tour", () => {
  test.use({ geolocation: MADRID });

  test("says that there are none nearby and shows the ones to explore", async ({ page }) => {
    await openHome(page);
    await locateButton(page).click();
    await expect(notice(page)).toContainText("No hay recorridos a menos de 150 km");
    await expect(group(page, "Cerca tuyo")).toHaveCount(0);
    for (const tour of [IN_USHUAIA, IN_NATALES]) {
      await expect(cardIn(page, "Explorar", tour)).toBeVisible();
    }
  });
});

test.describe("without permission", () => {
  test.use({ permissions: [], geolocation: USHUAIA });

  test("keeps the list by city and says why", async ({ page }) => {
    await openHome(page);
    await tapKeepingFocus(page, "Ver los que tengo cerca", "Ver los que tengo cerca");
    await expect(notice(page)).toContainText("No tenemos permiso");
    await expectByCity(page);
    await expect(locateButton(page)).toBeFocused();
  });
});

test.describe("with an answer that takes time", () => {
  interface Asked {
    onFound: PositionCallback;
    onError: PositionErrorCallback;
  }
  type WithAsked = typeof globalThis & { asked: Asked[] };

  const askedCount = (page: Page) =>
    page.evaluate(() => (globalThis as WithAsked).asked.length);

  // Both in the same task, so React cannot render between them.
  const tapTwice = (page: Page) =>
    locateButton(page).evaluate((element: HTMLElement) => {
      element.click();
      element.click();
    });

  test("two taps ask once, and after an error it can ask again", async ({ page }) => {
    await openHome(page);
    await page.evaluate(() => {
      const asked: Asked[] = [];
      (globalThis as WithAsked).asked = asked;
      Object.defineProperty(Geolocation.prototype, "getCurrentPosition", {
        value(onFound: PositionCallback, onError: PositionErrorCallback) {
          asked.push({ onFound, onError });
        },
      });
    });

    await tapTwice(page);
    await expect(notice(page)).toHaveText("Buscando tu ubicación...");
    await locateButton(page).click();
    expect(await askedCount(page)).toBe(1);

    await page.evaluate(() => {
      const timeout = { code: 3 } as GeolocationPositionError;
      (globalThis as WithAsked).asked[0].onError(timeout);
    });
    await expect(notice(page)).toContainText("No pudimos saber dónde estás");
    await expectByCity(page);

    await tapTwice(page);
    await expect(notice(page)).toHaveText("Buscando tu ubicación...");
    expect(await askedCount(page)).toBe(2);

    await page.evaluate((coords) => {
      (globalThis as WithAsked).asked[1].onFound({ coords } as GeolocationPosition);
    }, USHUAIA);
    await expect(cardIn(page, "Cerca tuyo", IN_USHUAIA)).toBeVisible();
    await expect(cardIn(page, "Explorar", IN_NATALES)).toBeVisible();
    await expect(notice(page)).toContainText("a menos de 150 km");
  });
});
