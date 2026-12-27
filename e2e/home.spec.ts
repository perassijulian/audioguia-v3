import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { button } from "./walk";

// From content/tours, drafts that only the preview build shows.
const IN_USHUAIA = { slug: "dev-test", place: "Ushuaia, Argentina" };
const IN_NATALES = { slug: "dev-test-natales", place: "Puerto Natales, Chile" };
const WITH_IMAGE = { slug: "barcos-y-naufragios", place: "Ushuaia, Argentina" };
const TOURS = [IN_USHUAIA, IN_NATALES, WITH_IMAGE];

const NEARBY = "Cerca de mí";
const ALL = "Todos";
const LOCATING = "Buscando tu ubicación... Se usa solo en este dispositivo";
const NEAR_USHUAIA = "Cerca tuyo, en Ushuaia";
const NEAR_NATALES = "Cerca tuyo, en Puerto Natales";

const USHUAIA = { latitude: -54.81234, longitude: -68.31234, accuracy: 3000 };
const PUERTO_NATALES = { latitude: -51.73456, longitude: -72.49876, accuracy: 3000 };
const MADRID = { latitude: 40.41678, longitude: -3.70379, accuracy: 3000 };

const group = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const linkTo = ({ slug }: { slug: string }) => `a[href="/recorridos/${slug}"]`;
const card = (page: Page, tour: { slug: string }) =>
  page.getByRole("listitem").filter({ has: page.locator(linkTo(tour)) });
const cardIn = (page: Page, name: string, tour: { slug: string }) =>
  group(page, name).locator(linkTo(tour));
const notice = (page: Page) => page.getByRole("status");

const expectChosen = async (page: Page, name: string) => {
  const filters = page.getByRole("group", { name: "Qué recorridos ver" });
  const chosen = filters.locator('[aria-pressed="true"]');
  await expect(chosen).toHaveText(name);
};

async function openHome(page: Page) {
  await page.goto("/");
  // Until the page answers to the taps. This filter asks for nothing.
  await expect(async () => {
    await button(page, "Ushuaia").click();
    await expect(button(page, "Ushuaia")).toHaveAttribute("aria-pressed", "true", { timeout: 500 });
  }).toPass({ timeout: 15_000 });
  await button(page, ALL).click();
  await expectChosen(page, ALL);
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
async function tapKeepingFocus(page: Page, name: string) {
  await button(page, name).focus();
  await page.keyboard.press("Enter");
  await expectChosen(page, name);
  await expect(button(page, name)).toBeFocused();
}

async function expectByCity(page: Page) {
  for (const tour of TOURS) await expect(cardIn(page, tour.place, tour)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Cerca tuyo" })).toHaveCount(0);
}

test("the server gives the list by city, without the scripts", async ({ request }) => {
  const html = await (await request.get("/")).text();
  for (const tour of TOURS) {
    expect(html).toContain(`href="/recorridos/${tour.slug}"`);
    expect(html).toContain(tour.place);
  }
  expect(html).not.toContain("Este punto no tiene audio.");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows all the tours, by city, and hides the filters", async ({ page }) => {
    await page.goto("/");
    await expectByCity(page);
    // Hidden, and not gone: a role would not find it in either case.
    const filters = page.locator('[aria-label="Qué recorridos ver"]');
    await expect(filters).toHaveCount(1);
    await expect(filters).toBeHidden();
  });
});

test("each tour shows its walk, and asks for nothing outside", async ({ page, baseURL }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("http") && !url.startsWith(`${baseURL}/`)) outside.push(url);
  });
  await openHome(page);

  // The first one has its stops in line and no saved image; the second, a single stop.
  for (const [tour, stops] of [[IN_USHUAIA, 3], [IN_NATALES, 1], [WITH_IMAGE, 6]] as const) {
    await card(page, tour).scrollIntoViewIfNeeded();
    await expect(card(page, tour).locator("circle")).toHaveCount(stops);
    await expect(card(page, tour).locator("img")).toHaveCount(tour === WITH_IMAGE ? 1 : 0);
  }
  await expect
    .poll(() =>
      card(page, WITH_IMAGE)
        .locator("img")
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(page.locator("canvas, .leaflet-container")).toHaveCount(0);
  expect(outside).toStrictEqual([]);

  for (const name of ["OpenFreeMap", "OpenMapTiles", "OpenStreetMap"]) {
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
});

test("the whole area of a tour opens it, with a single link named like the tour", async ({
  page,
}) => {
  await openHome(page);
  const link = card(page, IN_USHUAIA).getByRole("link");
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAccessibleName("Recorrido de prueba");
  // On the image, far from the title.
  await card(page, IN_USHUAIA).click({ position: { x: 20, y: 20 } });
  await expect(page).toHaveURL(`/recorridos/${IN_USHUAIA.slug}`);
});

test("the filters are easy to tap, and each city shows only its tours", async ({ page }) => {
  await openHome(page);
  for (const name of [NEARBY, ALL, "Ushuaia", "Puerto Natales"]) {
    const box = await button(page, name).boundingBox();
    expect(box?.height, name).toBeGreaterThanOrEqual(44);
    expect(box?.width, name).toBeGreaterThanOrEqual(44);
  }

  await tapKeepingFocus(page, "Puerto Natales");
  await expect(cardIn(page, IN_NATALES.place, IN_NATALES)).toBeVisible();
  await expect(group(page, IN_USHUAIA.place)).toHaveCount(0);

  await tapKeepingFocus(page, ALL);
  await expectByCity(page);
  expect(await readings(page)).toBe(0);
});

test.describe("in Ushuaia", () => {
  test.use({ geolocation: USHUAIA });

  test("asks for the location only after the tap, and it stays in the phone", async ({ page }) => {
    const sent: string[] = [];
    page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));

    await openHome(page);
    await expectByCity(page);
    expect(await readings(page)).toBe(0);

    await tapKeepingFocus(page, NEARBY);
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();
    await expect(card(page, IN_NATALES)).toHaveCount(0);
    await expect(notice(page)).toContainText("a menos de 150 km");
    expect(await readings(page)).toBe(1);

    await tapKeepingFocus(page, ALL);
    await expectByCity(page);
    await expect(notice(page)).toBeEmpty();

    await tapKeepingFocus(page, NEARBY);
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();
    expect(await readings(page), "coming back uses the position it had").toBe(1);

    await tapKeepingFocus(page, NEARBY);
    await expect.poll(() => readings(page), { message: "a second tap reads it again" }).toBe(2);
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();

    const saved = await page.evaluate(() =>
      JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]),
    );
    for (const text of [...sent, saved]) expect(text).not.toMatch(/54\.812|68\.312/);
  });
});

test.describe("in Puerto Natales", () => {
  test.use({ geolocation: PUERTO_NATALES });

  test("shows only the tour of Puerto Natales", async ({ page }) => {
    await openHome(page);
    await button(page, NEARBY).click();
    await expect(cardIn(page, NEAR_NATALES, IN_NATALES)).toBeVisible();
    await expect(card(page, IN_USHUAIA)).toHaveCount(0);
  });
});

test.describe("far from every tour", () => {
  test.use({ geolocation: MADRID });

  test("says that there are none nearby and shows all of them", async ({ page }) => {
    await openHome(page);
    await button(page, NEARBY).click();
    await expect(notice(page)).toContainText("No hay recorridos a menos de 150 km");
    await expectByCity(page);
  });
});

test.describe("without permission", () => {
  test.use({ permissions: [], geolocation: USHUAIA });

  test("keeps the list by city and says why", async ({ page }) => {
    await openHome(page);
    await tapKeepingFocus(page, NEARBY);
    await expect(notice(page)).toContainText("No tenemos permiso");
    await expectByCity(page);
    await expect(button(page, NEARBY)).toBeFocused();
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

  const holdAnswers = (page: Page) =>
    page.evaluate(() => {
      const asked: Asked[] = [];
      (globalThis as WithAsked).asked = asked;
      Object.defineProperty(Geolocation.prototype, "getCurrentPosition", {
        value(onFound: PositionCallback, onError: PositionErrorCallback) {
          asked.push({ onFound, onError });
        },
      });
    });

  const answer = (page: Page, asked: number) =>
    page.evaluate(
      ({ coords, index }) => {
        (globalThis as WithAsked).asked[index].onFound({ coords } as GeolocationPosition);
      },
      { coords: USHUAIA, index: asked },
    );

  const failAnswer = (page: Page, asked: number) =>
    page.evaluate((index) => {
      const timeout = { code: 3 } as GeolocationPositionError;
      (globalThis as WithAsked).asked[index].onError(timeout);
    }, asked);

  // Both in the same task, so React cannot render between them.
  const tapTwice = (page: Page) =>
    button(page, NEARBY).evaluate((element: HTMLElement) => {
      element.click();
      element.click();
    });

  test("two taps ask once, and after an error it can ask again", async ({ page }) => {
    await openHome(page);
    await holdAnswers(page);

    await tapTwice(page);
    await expect(notice(page)).toContainText(LOCATING);
    await button(page, NEARBY).click();
    expect(await askedCount(page)).toBe(1);

    await failAnswer(page, 0);
    await expect(notice(page)).toContainText("No pudimos saber dónde estás");
    await expectByCity(page);

    await tapTwice(page);
    await expect(notice(page)).toContainText(LOCATING);
    expect(await askedCount(page)).toBe(2);

    await answer(page, 1);
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();
    await expect(card(page, IN_NATALES)).toHaveCount(0);
    await expect(notice(page)).toContainText("a menos de 150 km");
  });

  test("a second tap keeps the list while it looks, and an error brings back all of them", async ({
    page,
  }) => {
    await openHome(page);
    await holdAnswers(page);
    await button(page, NEARBY).click();
    await answer(page, 0);
    await expect(notice(page)).toContainText("a menos de 150 km");

    await button(page, NEARBY).click();
    await expect(notice(page)).toContainText(LOCATING);
    expect(await askedCount(page)).toBe(2);
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();
    await expect(card(page, IN_NATALES)).toHaveCount(0);

    await failAnswer(page, 1);
    await expect(notice(page)).toContainText("No pudimos saber dónde estás");
    await expectByCity(page);
  });

  test("an answer that comes after choosing something else does not change the list", async ({
    page,
  }) => {
    await openHome(page);
    await holdAnswers(page);
    await button(page, NEARBY).click();
    await button(page, "Puerto Natales").click();
    await answer(page, 0);
    await expectChosen(page, "Puerto Natales");
    await expect(cardIn(page, IN_NATALES.place, IN_NATALES)).toBeVisible();
    await expect(notice(page)).toBeEmpty();

    await button(page, NEARBY).click();
    await expect(cardIn(page, NEAR_USHUAIA, IN_USHUAIA)).toBeVisible();
    expect(await askedCount(page)).toBe(1);
  });
});
