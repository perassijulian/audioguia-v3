import { mkdir } from "node:fs/promises";
import path from "node:path";
import { writeAtomically, writeJsonFile } from "../audio/json-file";
import { isCi } from "../ci";
import { fileHash } from "../content/hashes";
import { listTourSlugs, loadTour } from "../content/load";
import {
  currentMapImage,
  MAP_FILE,
  type MapImage,
  mapImageHash,
  mapImagePath,
  walkOf,
} from "../content/map-image";
import type { Tour } from "../content/schema";
import { findBrokenMapImage, formatIssue } from "../content/validate";
import { visible } from "../content/visible";
import { currentRoute } from "../content/walking-route";
import { type Frame, frameOf, verticesOf } from "./route-drawing";

/** The city inside the frame, without the walk, as a WebP. */
export type DrawBackground = (frame: Pick<Frame, "center" | "zoom">) => Promise<Uint8Array>;

export interface MapImageContext {
  root: string;
  env: Record<string, string | undefined>;
  print: (text: string) => void;
  printError: (text: string) => void;
  drawBackground: DrawBackground;
}

async function loadDrawableTour(slug: string, contentDir: string): Promise<Tour> {
  const { tour, issues } = await loadTour(slug, contentDir);
  // La imagen guardada se puede reemplazar aunque sus datos estén rotos.
  const problems = issues.filter((issue) => issue.path !== MAP_FILE);
  if (!tour || problems.length > 0) {
    throw new Error(["Primero corregí el contenido:", ...problems.map(formatIssue)].join("\n"));
  }
  if (tour.points.length === 0) throw new Error("El recorrido necesita al menos un punto.");
  if (tour.route !== null && currentRoute(tour) === null) {
    throw new Error(`El camino a pie venció. Primero corré pnpm content:route ${slug}`);
  }
  return tour;
}

const isSaved = async (tour: Tour, publicDir: string) =>
  currentMapImage(tour) !== null && (await findBrokenMapImage(tour, publicDir)).length === 0;

/** Devuelve el código de salida. */
export async function runGenerateMapImage(
  args: string[],
  { root, env, print, printError, drawBackground }: MapImageContext,
): Promise<number> {
  const contentDir = path.join(root, "content/tours");
  const publicDir = path.join(root, "public");
  try {
    const slugs = await listTourSlugs(contentDir);
    const [slug] = args;
    if (args.length !== 1 || !slugs.includes(slug)) {
      throw new Error(
        `Uso: pnpm content:map <slug>\nRecorridos: ${slugs.map(visible).join(", ")}`,
      );
    }
    const tour = await loadDrawableTour(slug, contentDir);
    const dataFile = `content/tours/${slug}/${MAP_FILE}`;
    const imageFile = mapImagePath(slug);

    if (await isSaved(tour, publicDir)) {
      print(`El camino no cambió: no se dibujó de nuevo. Para rehacer la imagen, borrá ${dataFile}.`);
      return 0;
    }

    if (isCi(env)) throw new Error("En CI no se llama al servidor de mapas.");
    const walk = walkOf(tour);
    let image: Uint8Array;
    try {
      image = await drawBackground(frameOf(verticesOf(walk)));
    } catch (error) {
      throw new Error(`No se guardó nada: ${error instanceof Error ? error.message : error}`);
    }
    // Si se corta entre los dos archivos, la validación nota que no van juntos.
    const target = path.join(publicDir, imageFile);
    await mkdir(path.dirname(target), { recursive: true });
    await writeAtomically(target, image);
    const data: MapImage = { madeWith: mapImageHash(walk), fileHash: fileHash(image) };
    await writeJsonFile(path.join(root, dataFile), data);

    if (tour.route === null && tour.points.length > 1) {
      print("El recorrido no tiene camino a pie: el encuadre es el de la línea recta entre puntos.");
    }
    const kilobytes = Math.ceil(image.byteLength / 1024);
    print(`Guardado en public/${imageFile} (${kilobytes} KB). Miralo antes de commitearlo.`);
    return 0;
  } catch (error) {
    printError(error instanceof Error ? error.message : String(error));
    return 1;
  }
}
