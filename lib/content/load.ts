import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import { parseYamlFrontmatter } from "../frontmatter";
import { approvalsFileSchema, NO_APPROVALS } from "./approvals";
import { claimsFileSchema, EMPTY_CLAIMS, TOUR_SUBJECT } from "./claims";
import { audioPath } from "./hashes";
import { MAP_FILE, mapImageSchema } from "./map-image";
import {
  type AudioEntry,
  audioFileSchema,
  type ContentIssue,
  pointFrontmatterSchema,
  type Tour,
  tourFileSchema,
  type TourPoint,
} from "./schema";
import {
  ROUTE_FILE,
  walkingRouteSchema,
  type Walkway,
  WALKWAYS_FILE,
  walkwaysFileSchema,
} from "./walking-route";

const POINT_FILE = /^\d{2}-[a-z0-9-]+\.md$/;
const AUDIO_EXTENSIONS = ["mp3", "wav"];

type Report = (path: string, message: string) => void;

const defaultContentDir = () => path.join(process.cwd(), "content/tours");

const firstLine = (error: unknown) =>
  (error instanceof Error ? error.message : String(error)).split("\n")[0];

async function readOrReport<T>(
  operation: Promise<T>,
  file: string,
  report: Report,
  whenMissing: () => T | null = () => {
    report(file, "file not found");
    return null;
  },
): Promise<T | null> {
  try {
    return await operation;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return whenMissing();
    report(file, `cannot be read: ${code ?? firstLine(error)}`);
    return null;
  }
}

function parseWith<S extends z.ZodType>(
  schema: S,
  data: unknown,
  file: string,
  report: Report,
): z.output<S> | null {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  for (const issue of result.error.issues) {
    const field = issue.path.map(String).join(".");
    report(file, field === "" ? issue.message : `${field}: ${issue.message}`);
  }
  return null;
}

function parseJson<S extends z.ZodType>(
  schema: S,
  json: string,
  file: string,
  report: Report,
): z.output<S> | null {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (error) {
    report(file, `invalid JSON: ${firstLine(error)}`);
    return null;
  }
  return parseWith(schema, data, file, report);
}

function parsePoint(id: string, markdown: string, file: string, report: Report): TourPoint | null {
  let parsed: { data: unknown; content: string };
  try {
    parsed = parseYamlFrontmatter(markdown);
  } catch (error) {
    report(file, `invalid frontmatter: ${firstLine(error)}`);
    return null;
  }
  const frontmatter = parseWith(pointFrontmatterSchema, parsed.data, file, report);
  return frontmatter && { id, ...frontmatter, script: parsed.content.trim() };
}

async function loadPoints(tourDir: string, order: string[], report: Report) {
  const entries = await readOrReport(readdir(path.join(tourDir, "points")), "points", report, () => []);
  // Sin poder leer la carpeta no se sabe qué puntos faltan: alcanza con ese único problema.
  if (!entries) return { points: [], fileIds: new Set(order) };

  const fileNames = entries.filter((name) => !name.startsWith(".")).sort();
  const fileIds = new Set(fileNames.map((name) => path.parse(name).name));
  const pointById = new Map<string, TourPoint>();

  for (const fileName of fileNames) {
    const file = `points/${fileName}`;
    if (!POINT_FILE.test(fileName)) {
      report(file, `"${fileName}" must be named like 01-some-name.md`);
      continue;
    }
    const id = path.parse(fileName).name;
    if (!order.includes(id)) report(file, `"${id}" is not in the order of tour.json`);
    const markdown = await readOrReport(readFile(path.join(tourDir, file), "utf8"), file, report);
    const point = markdown === null ? null : parsePoint(id, markdown, file, report);
    if (point) pointById.set(id, point);
  }

  const uniqueOrder = [...new Set(order)];
  for (const id of uniqueOrder) {
    if (order.indexOf(id) !== order.lastIndexOf(id)) {
      report("tour.json", `order: duplicate id "${id}"`);
    }
    if (!fileIds.has(id)) report("tour.json", `order: "${id}" has no file in points/`);
  }

  const points = uniqueOrder.flatMap((id) => pointById.get(id) ?? []);
  return { points, fileIds };
}

async function loadOptionalJson<S extends z.ZodType>(
  schema: S,
  tourDir: string,
  file: string,
  report: Report,
): Promise<z.output<S> | null> {
  const read = readFile(path.join(tourDir, file), "utf8");
  const json = await readOrReport(read, file, report, () => null);
  return json === null ? null : parseJson(schema, json, file, report);
}

async function loadAudio(slug: string, tourDir: string, pointIds: Set<string>, report: Report) {
  const file = "audio.json";
  const entries = await loadOptionalJson(audioFileSchema, tourDir, file, report);
  const audio: Record<string, AudioEntry> = {};

  for (const [id, entry] of Object.entries(entries?.points ?? {})) {
    const name = audioPath(slug, id, entry.fileHash);
    if (!pointIds.has(id)) {
      report(file, `"${id}" is not a point of this tour`);
    } else if (!AUDIO_EXTENSIONS.some((extension) => entry.file === `${name}.${extension}`)) {
      report(file, `${id}: "${entry.file}" must be named ${name}.mp3 or .wav`);
    } else {
      audio[id] = entry;
    }
  }
  return audio;
}

async function loadClaims(tourDir: string, pointIds: Set<string>, report: Report) {
  const file = "claims.json";
  const claims = (await loadOptionalJson(claimsFileSchema, tourDir, file, report)) ?? EMPTY_CLAIMS;
  const subjects = new Set([
    ...claims.claims.map(({ subject }) => subject),
    ...Object.keys(claims.reviews),
  ]);
  subjects.delete(TOUR_SUBJECT);
  for (const id of new Set([...subjects, ...Object.keys(claims.coordinates)])) {
    if (!pointIds.has(id)) report(file, `"${id}" is not a point of this tour`);
  }
  return claims;
}

async function loadWalkways(
  tourDir: string,
  order: string[],
  pointIds: Set<string>,
  report: Report,
): Promise<Walkway[]> {
  const file = WALKWAYS_FILE;
  const { walkways } = (await loadOptionalJson(walkwaysFileSchema, tourDir, file, report)) ?? {
    walkways: [],
  };
  const seen = new Set<string>();
  for (const { from, to } of walkways) {
    const next = order[order.indexOf(from) + 1];
    if (seen.has(from)) {
      report(file, `"${from}" has more than one walkway`);
    } else if (!pointIds.has(from)) {
      report(file, `"${from}" is not a point of this tour`);
    } else if (from === order.at(-1)) {
      report(file, `"${from}" is the last point, no leg starts there`);
    } else if (to !== next) {
      report(file, `the walkway from "${from}" goes to "${to}", but the next point is "${next}"`);
    }
    seen.add(from);
  }
  return walkways;
}

export async function listTourSlugs(contentDir = defaultContentDir()): Promise<string[]> {
  const entries = await readdir(contentDir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

export async function loadTour(
  slug: string,
  contentDir = defaultContentDir(),
): Promise<{ tour: Tour | null; issues: ContentIssue[] }> {
  const issues: ContentIssue[] = [];
  const report: Report = (file, message) => issues.push({ tour: slug, path: file, message });
  const tourDir = path.join(contentDir, slug);

  const read = readFile(path.join(tourDir, "tour.json"), "utf8");
  const json = await readOrReport(read, "tour.json", report);
  const tourFile = json === null ? null : parseJson(tourFileSchema, json, "tour.json", report);
  if (!tourFile) return { tour: null, issues };

  const { order, ...details } = tourFile;
  const { points, fileIds } = await loadPoints(tourDir, order, report);
  const audio = await loadAudio(slug, tourDir, fileIds, report);
  const walkways = await loadWalkways(tourDir, order, fileIds, report);
  const route = await loadOptionalJson(walkingRouteSchema, tourDir, ROUTE_FILE, report);
  const mapImage = await loadOptionalJson(mapImageSchema, tourDir, MAP_FILE, report);
  const claims = await loadClaims(tourDir, fileIds, report);
  // Una aprobación de un punto borrado no es un problema: solo el comando de aprobación la quita.
  const approvals =
    (await loadOptionalJson(approvalsFileSchema, tourDir, "approvals.json", report)) ?? NO_APPROVALS;
  return {
    tour: { slug, ...details, points, audio, walkways, route, mapImage, claims, approvals },
    issues,
  };
}
