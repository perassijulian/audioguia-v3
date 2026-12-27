// The walk of /probar-recorrido. It is not a test of CI: it says what happened and takes pictures,
// and whoever reads them decides. The cases are in .claude/skills/probar-recorrido/casos.md.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { stripVTControlCharacters } from "node:util";
import { expect, test as base } from "@playwright/test";
import type { BrowserContext, Page, TestInfo } from "@playwright/test";
import { listTourSlugs, loadTour } from "../lib/content/load";
import { distanceM } from "../lib/geo/distance";
import type { LatLng } from "../lib/geo/distance";
import {
  button,
  closePoints,
  download,
  followsTap,
  followWalk,
  goOffline,
  listenButton,
  northOf,
  openPoints,
  openPreparation,
  reloadFromSavedCopy,
  REPORT_PREFIX,
} from "./walk";
import type { Fix, WalkPoint } from "./walk";

interface Stop extends WalkPoint {
  radiusM: number;
}

// Real audios last minutes: only the beginning and the end of each one sound.
const CUT = { prefix: REPORT_PREFIX, headS: 6, tailS: 4 };
const AUDIO_END_TIMEOUT_MS = 20_000;
// Less than the screen, because the buttons at the bottom of a page cover a part of it.
const SCROLL_PX = 600;
// Scrolling less than this shows the same screen again.
const MIN_SCROLL_PX = 24;
// The list of points scrolls inside the panel, which leaves less of it in sight.
const POINTS = "#puntos-del-panel";
const POINTS_SCROLL_PX = 250;

function cutLongAudios({ prefix, headS, tailS }: typeof CUT) {
  document.addEventListener(
    "timeupdate",
    ({ target }) => {
      if (!(target instanceof HTMLAudioElement) || target.paused) return;
      const from = target.currentTime;
      const to = target.duration - tailS;
      // The second of margin: a jump can land a bit before the time it was asked for.
      if (!Number.isFinite(to) || from < headS || from > to - 1) return;
      target.currentTime = to;
      console.debug(prefix + JSON.stringify({ kind: "cut", from, to }));
    },
    true,
  );
}

function refusePlayOutsideTaps(prefix: string) {
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (window.event?.type === "click") return play.call(this);
    console.debug(prefix + JSON.stringify({ kind: "play-refused" }));
    return Promise.reject(new DOMException("Refused by the walk", "NotAllowedError"));
  };
}

async function loadStops() {
  const slug = process.env.TOUR_SLUG ?? "";
  if (!(await listTourSlugs()).includes(slug)) throw new Error(`There is no tour "${slug}"`);
  const { tour } = await loadTour(slug);
  if (tour === null) throw new Error(`The tour "${slug}" cannot be read`);
  // The app only starts by itself the points with audio.
  const stops: Stop[] = tour.points.filter(({ id }) => id in tour.audio);
  return { tour, stops };
}

// Half way from the first point to the second, measured between the edges of their radii. If another
// point covers that place, or there is no second one, next to the first.
function betweenPoints(stops: Stop[], farAway: Fix): Fix {
  const [first, second] = stops;
  const isOutside = (place: LatLng) =>
    stops.every((stop) => distanceM(stop, place) > stop.radiusM);
  const nextToFirst = first.radiusM + 30;
  const places = [northOf(first, nextToFirst), northOf(first, -nextToFirst)];
  if (second !== undefined) {
    const distance = distanceM(first, second);
    const part = (first.radiusM + distance - second.radiusM) / 2 / distance;
    places.unshift({
      lat: first.lat + (second.lat - first.lat) * part,
      lng: first.lng + (second.lng - first.lng) * part,
      accuracyM: 5,
    });
  }
  return places.find(isOutside) ?? farAway;
}

async function followTourist(context: BrowserContext, page: Page, info: TestInfo) {
  const { tour, stops } = await loadStops();
  info.setTimeout(60_000 + stops.length * 30_000);
  const run = `${info.project.name}-${info.repeatEachIndex + 1}`;
  const dir = path.join(info.project.outputDir, "caminata", info.title, run);
  await mkdir(dir, { recursive: true });

  const startMs = Date.now();
  const log: string[] = [];
  const note = (text: string) =>
    log.push(`${((Date.now() - startMs) / 1000).toFixed(1)} s  ${text}`);

  const walk = await followWalk(context, page);
  page.on("console", (message) => {
    const text = message.text();
    if (text.startsWith(REPORT_PREFIX) && !text.includes('"timeupdate"')) note(`    ${text}`);
  });
  page.on("pageerror", (error) => note(`    error de la página: ${error.message}`));
  await context.addInitScript(cutLongAudios, CUT);
  // No picture of the panel half way.
  await page.emulateMedia({ reducedMotion: "reduce" });

  const northernmost = tour.points.reduce((a, b) => (b.lat > a.lat ? b : a));
  const farAway = northOf(northernmost, 500);
  await walk.placeAt(farAway);

  const saw = async (what: string, wait: Promise<unknown>) => {
    const happened = await wait.then(
      () => true,
      () => false,
    );
    note(`${happened ? "PASÓ" : "NO PASÓ"}: ${what}`);
  };

  const sawAfterTap = async (what: string, name: string, type: "pause" | "playing", stop: Stop) => {
    const tappedAt = walk.entries.length;
    await tap(name);
    const isDone = () => followsTap(walk.entries.slice(tappedAt), type, stop);
    await saw(`${what} ${stop.id}`, expect.poll(isDone).toBe(true));
  };

  const tap = async (name: string) => {
    note(`TOCA ${name}`);
    await button(page, name).click();
  };

  // What scrolls, in parts, as whoever scrolls sees it.
  const shootParts = async (file: string, scroller: string, stepPx: number) => {
    const element = page.locator(scroller);
    const scrollablePx = await element.evaluate(
      ({ scrollHeight, clientHeight }) => scrollHeight - clientHeight,
    );
    const lastPart = scrollablePx < MIN_SCROLL_PX ? 0 : Math.ceil(scrollablePx / stepPx);
    for (let part = 0; part <= lastPart; part += 1) {
      await element.evaluate((node, top) => node.scrollTo(0, top), part * stepPx);
      await page
        .waitForFunction(() =>
          Array.from(document.images).every((image) => {
            const { top, bottom } = image.getBoundingClientRect();
            return image.complete || bottom < 0 || top > window.innerHeight;
          }),
        )
        .catch(() => note("NO PASÓ: terminan de cargar las imágenes"));
      await page.screenshot({ path: path.join(dir, `${file}-${part + 1}.png`) });
    }
    await element.evaluate((node) => node.scrollTo(0, 0));
  };

  let shotCount = 0;
  const tourist = {
    walk,
    tour,
    stops,
    note,
    saw,
    sawAfterTap,

    // The whole screen. During the walk, first with the panel closed and then with it open.
    async shoot(name: string) {
      shotCount += 1;
      const file = `${String(shotCount).padStart(2, "0")}-${name}`;
      note(`CAPTURA ${file}`);
      await page
        .getByText("Cargando el mapa...")
        .waitFor({ state: "detached" })
        .catch(() => note("NO PASÓ: termina de cargar el mapa"));
      await shootParts(file, "html", SCROLL_PX);
      if (!(await button(page, "Ver los puntos").isVisible())) return;
      await openPoints(page);
      await shootParts(`${file}-puntos`, POINTS, POINTS_SCROLL_PX);
      await closePoints(page);
    },

    tap,

    async start() {
      await openPreparation(page, tour.slug);
      await tap("Empezar");
      await walk.waitForFix(farAway);
    },

    // Two readings in a row, which is what a point asks for.
    async arrive(stop: Stop) {
      note(`LLEGA A ${stop.id}`);
      await walk.move(northOf(stop, stop.radiusM / 2));
      await walk.move(northOf(stop, stop.radiusM / 4));
    },

    async leave() {
      note("SE ALEJA de todos los puntos");
      await walk.move(farAway);
    },

    async walkBetweenPoints() {
      note("CAMINA entre dos puntos, fuera de los radios");
      await walk.move(betweenPoints(stops, farAway));
    },

    // In a long tour the markers cover the person until the map is closer. The map opens at zoom 16 or
    // less and ends at 19, so three taps always find the button enabled.
    async zoomOnPerson() {
      // Without a position there is no button, and Chromium can report an error after the last reading.
      if (!(await button(page, "Centrar en mí").isVisible())) {
        note("NO HAY Centrar en mí: repite la lectura");
        await walk.move(farAway);
        await walk.move(betweenPoints(stops, farAway));
      }
      for (const name of ["Centrar en mí", "Acercar", "Acercar", "Acercar"]) {
        await tap(name);
        // The map ignores a tap during its animation, which lasts a quarter of a second.
        await page.waitForTimeout(500);
      }
    },

    sounds: (stop: Stop) => saw(`suena ${stop.id}`, walk.expectSounding(stop)),

    async ends(stop: Stop) {
      if (walk.audioEvents("playing", stop).length === 0) {
        note(`NO PASÓ: termina ${stop.id}, que no sonó`);
        return;
      }
      const endCount = () => walk.audioEvents("ended", stop).length;
      await saw(
        `termina ${stop.id}`,
        expect.poll(endCount, { timeout: AUDIO_END_TIMEOUT_MS }).toBeGreaterThan(0),
      );
    },

    async finish() {
      for (const { message } of info.errors) {
        note(`EL CASO SE CORTÓ: ${stripVTControlCharacters(message ?? "")}`);
      }
      if (info.errors.length > 0) {
        await page.screenshot({ path: path.join(dir, "99-corte.png") }).catch(() => {});
      }
      note(`FIN: ${info.status}`);
      await writeFile(path.join(dir, "registro.txt"), `${log.join("\n")}\n`);
    },
  };
  return tourist;
}

const test = base.extend<{ tourist: Awaited<ReturnType<typeof followTourist>> }>({
  tourist: async ({ context, page }, provide, info) => {
    const tourist = await followTourist(context, page, info);
    await provide(tourist);
    await tourist.finish();
  },
});

const needs = (stops: Stop[], count: number) =>
  test.skip(stops.length < count, `It needs ${count} points with audio`);

test("1-camino", async ({ page, tourist }) => {
  const { tour, stops, shoot, sounds, ends, arrive } = tourist;
  await page.goto("/");
  await shoot("inicio");
  await page.goto(`/recorridos/${tour.slug}`);
  await shoot("recorrido");
  await openPreparation(page, tour.slug);
  await shoot("preparacion");
  await tourist.start();
  await shoot("lejos");
  for (const stop of stops) {
    await arrive(stop);
    await sounds(stop);
    await shoot(`suena-${stop.id}`);
    await ends(stop);
    if (stop === stops[0]) {
      await tourist.walkBetweenPoints();
      await shoot("entre-puntos");
    }
  }
  await shoot("final");
  if (stops.length === 0) return;
  await tourist.leave();
  await tourist.walkBetweenPoints();
  await tourist.zoomOnPerson();
  await shoot("cerca-en-el-mapa");
});

test.describe(() => {
  test.use({ permissions: [] });

  test("2-gps-negado", async ({ page, tourist }) => {
    const { tour, walk, stops, tap, saw, shoot, sounds } = tourist;
    needs(stops, 1);
    await openPreparation(page, tour.slug);
    await tap("Empezar");
    const isDenied = () =>
      walk.current().some((entry) => entry.kind === "geo-error" && entry.code === 1);
    await saw("el navegador niega la ubicación", expect.poll(isDenied).toBe(true));
    await shoot("sin-permiso");
    tourist.note(`TOCA Escuchar ${stops[0].title}`);
    await openPoints(page);
    await listenButton(page, stops[0]).click();
    await closePoints(page);
    await sounds(stops[0]);
    await shoot("a-mano");
  });
});

test("3-play-bloqueado", async ({ context, page, tourist }) => {
  const { stops, saw, shoot, sounds } = tourist;
  needs(stops, 1);
  await context.addInitScript(refusePlayOutsideTaps, REPORT_PREFIX);
  await tourist.start();
  await tourist.arrive(stops[0]);
  await saw("aparece Tocá para escuchar", button(page, "Tocá para escuchar").waitFor());
  await shoot("bloqueado");
  await tourist.tap("Tocá para escuchar");
  await sounds(stops[0]);
  await shoot("desbloqueado");
});

test("4-otro-sonando", async ({ tourist }) => {
  const { stops, shoot, sounds, ends, arrive } = tourist;
  needs(stops, 2);
  await tourist.start();
  await arrive(stops[0]);
  await sounds(stops[0]);
  await arrive(stops[1]);
  await shoot("espera");
  await ends(stops[0]);
  await sounds(stops[1]);
  await shoot("suena-el-segundo");
  if (stops.length < 3) {
    tourist.note("SIN PROBAR: irse antes de que termine el otro pide 3 puntos con audio");
    return;
  }
  await arrive(stops[2]);
  await tourist.leave();
  await ends(stops[1]);
  await shoot("se-fue-antes");
});

test("5-pausa", async ({ tourist }) => {
  const { stops, sawAfterTap, shoot, sounds, ends, arrive } = tourist;
  needs(stops, 2);
  await tourist.start();
  await arrive(stops[0]);
  await sounds(stops[0]);
  await sawAfterTap("se detiene", "Pausar", "pause", stops[0]);
  await shoot("en-pausa");
  await arrive(stops[1]);
  await shoot("llega-en-pausa");
  await sawAfterTap("vuelve a sonar", "Seguir", "playing", stops[0]);
  await shoot("retoma");
  await ends(stops[0]);
  await sounds(stops[1]);
  await shoot("suena-el-segundo");
});

test("6-recarga", async ({ page, tourist }) => {
  const { stops, tap, saw, shoot, sounds, arrive, walk } = tourist;
  needs(stops, 2);
  await tourist.start();
  await arrive(stops[0]);
  await sounds(stops[0]);
  tourist.note("RECARGA la página");
  await page.reload();
  await saw("ofrece Continuar", button(page, "Continuar").waitFor());
  await shoot("oferta");
  await tap("Continuar");
  await walk.waitForFix(northOf(stops[0], stops[0].radiusM / 4));
  await arrive(stops[0]);
  await shoot("sigue-en-el-primero");
  await arrive(stops[1]);
  await sounds(stops[1]);
  await shoot("suena-el-segundo");
});

test("7-sin-conexion", async ({ page, tourist }) => {
  const { tour, stops, tap, saw, shoot, sounds, arrive, walk } = tourist;
  needs(stops, 2);
  await openPreparation(page, tour.slug);
  tourist.note("TOCA Descargar");
  await download(page);
  await shoot("descargado");
  await tap("Empezar");
  await arrive(stops[0]);
  await sounds(stops[0]);
  tourist.note("SE QUEDA SIN CONEXIÓN y recarga");
  await goOffline(page);
  await reloadFromSavedCopy(page);
  await saw("ofrece Continuar", button(page, "Continuar").waitFor());
  await shoot("oferta");
  await tap("Continuar");
  await walk.waitForFix(northOf(stops[0], stops[0].radiusM / 4));
  await arrive(stops[1]);
  await sounds(stops[1]);
  await shoot("suena-el-segundo");
});

test("8-salteados", async ({ tourist }) => {
  const { stops, shoot, sounds, ends, arrive } = tourist;
  needs(stops, 3);
  await tourist.start();
  await arrive(stops[0]);
  await sounds(stops[0]);
  await ends(stops[0]);
  await arrive(stops[2]);
  await sounds(stops[2]);
  await ends(stops[2]);
  await shoot("salteo-el-segundo");
  await arrive(stops[1]);
  await sounds(stops[1]);
  await shoot("vuelve-al-segundo");
});

test("9-inverso", async ({ tourist }) => {
  const { stops, shoot, sounds, ends, arrive } = tourist;
  needs(stops, 2);
  await tourist.start();
  for (const stop of stops.toReversed()) {
    await arrive(stop);
    await sounds(stop);
    await shoot(`suena-${stop.id}`);
    await ends(stop);
  }
  await shoot("final");
});
