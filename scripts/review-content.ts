import { copyFile, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { z } from "zod";
import { TOUR_SUBJECT } from "../lib/content/claims";
import { listTourSlugs, loadTour } from "../lib/content/load";
import {
  expiredApprovals,
  recordReviews,
  reopen,
  subjectsOf,
  type Verification,
  withoutReview,
} from "../lib/content/reviews";
import type { ContentIssue, Tour } from "../lib/content/schema";
import { formatIssue } from "../lib/content/validate";
import { visible } from "../lib/content/visible";
import { localDate } from "./local-date";

const USAGE = `Uso: pnpm content:review open <slug> <sujeto>...
     pnpm content:review record <slug> <carpeta> <sujeto>...
     pnpm content:review status <slug>`;

class Refusal extends Error {}

const tourDir = (slug: string) => path.join(process.cwd(), "content/tours", slug);

const saveJson = (file: string, data: unknown) =>
  writeFile(file, `${JSON.stringify(data, null, 2)}\n`);

const listed = (items: string[], none: string) => items.join(", ") || none;

function withoutIssues({ tour, issues }: { tour: Tour | null; issues: ContentIssue[] }): Tour {
  if (tour && issues.length === 0) return tour;
  throw new Refusal(["Primero corregí el contenido:", ...issues.map(formatIssue)].join("\n"));
}

function checkSubjects(tour: Tour, subjects: string[]): string[] {
  const known = subjectsOf(tour);
  if (subjects.length > 0 && subjects.every((subject) => known.includes(subject))) {
    return [...new Set(subjects)];
  }
  const unknown = subjects.filter((subject) => !known.includes(subject)).map(visible);
  const reason = unknown.length > 0 ? `No existe: ${unknown.join(", ")}` : "Falta nombrar un sujeto.";
  throw new Refusal(`${reason}\nSujetos: ${known.join(", ")}`);
}

/** Arma lo único que ve el verificador, sin ningún veredicto. */
async function writeCopy(tour: Tour, subjects: string[]): Promise<string> {
  const source = tourDir(tour.slug);
  const copy = await mkdtemp(path.join(tmpdir(), "guion-"));
  await mkdir(path.join(copy, "points"));
  const files = ["tour.json", ...tour.points.map(({ id }) => `points/${id}.md`)];
  for (const file of files) await copyFile(path.join(source, file), path.join(copy, file));
  const { claims, coordinates } = reopen(tour.claims, subjectsOf(tour));
  await saveJson(path.join(copy, "claims.json"), { claims, coordinates });
  await saveJson(path.join(copy, "subjects.json"), subjects);
  return copy;
}

async function readCopy(folder: string): Promise<Verification> {
  const file = path.join(folder, "subjects.json");
  let subjects: string[];
  try {
    subjects = z.array(z.string()).parse(JSON.parse(await readFile(file, "utf8")));
  } catch {
    throw new Refusal(`No es una carpeta de "open": no se pudo leer ${visible(file)}`);
  }
  const { dir, base } = path.parse(path.resolve(folder));
  return { copy: withoutIssues(await loadTour(base, dir)), subjects };
}

async function open(tour: Tour, args: string[]): Promise<number> {
  const named = checkSubjects(tour, args);
  // El título y la descripción resumen los puntos: si uno cambia, pueden quedar viejos.
  const subjects = [TOUR_SUBJECT, ...named.filter((subject) => subject !== TOUR_SUBJECT)];
  const copy = await writeCopy(tour, subjects);
  await saveJson(path.join(tourDir(tour.slug), "claims.json"), reopen(tour.claims, subjects));
  console.log(`Sujetos: ${subjects.join(", ")}\n${copy}`);
  return 0;
}

async function record(tour: Tour, [folder, ...args]: string[]): Promise<number> {
  const subjects = checkSubjects(tour, args);
  const verification = await readCopy(folder);
  const { claims, recorded, problems } = recordReviews(tour, verification, subjects, localDate());
  if (recorded.length > 0) await saveJson(path.join(tourDir(tour.slug), "claims.json"), claims);
  console.log(`Revisiones registradas: ${listed(recorded, "ninguna")}`);
  if (problems.length === 0) return 0;
  console.error(["Sin registrar:", ...problems.map(visible)].join("\n"));
  return 1;
}

function status(tour: Tour): number {
  const missing = withoutReview(tour);
  console.log(`Sin revisión vigente: ${listed(missing, "ninguno")}`);
  console.log(`Aprobaciones vencidas: ${listed(expiredApprovals(tour), "ninguna")}`);
  return missing.length === 0 ? 0 : 1;
}

async function main([action, slug, ...args]: string[]): Promise<number> {
  const slugs = await listTourSlugs();
  const isValid = action === "status" ? args.length === 0 : ["open", "record"].includes(action);
  if (!isValid || !slugs.includes(slug)) {
    throw new Refusal(`${USAGE}\nRecorridos: ${slugs.map(visible).join(", ")}`);
  }
  const tour = withoutIssues(await loadTour(slug));
  if (action === "open") return open(tour, args);
  if (action === "record") return record(tour, args);
  return status(tour);
}

main(process.argv.slice(2)).then(
  (exitCode) => {
    process.exitCode = exitCode;
  },
  (error: unknown) => {
    console.error(error instanceof Refusal ? error.message : error);
    process.exitCode = 1;
  },
);
