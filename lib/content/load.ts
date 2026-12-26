import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import type { z } from "zod";
import {
  type AudioEntry,
  audioFileSchema,
  type ContentIssue,
  pointFrontmatterSchema,
  type Tour,
  tourFileSchema,
  type TourPoint,
} from "./schema";

const POINT_FILE = /^\d{2}-[a-z0-9-]+\.md$/;
const AUDIO_FILE_SUFFIX = /^[0-9a-f]{8}\.(mp3|wav)$/;

const FRONTMATTER_LANGUAGE = /^\uFEFF?---(?!-)([^\n]*)/;
const YAML_NAMES = ["", "yaml", "yml"];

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

// gray-matter ejecuta el frontmatter marcado como JavaScript, así que se filtra antes de llamarlo.
function assertYamlFrontmatter(markdown: string) {
  const language = FRONTMATTER_LANGUAGE.exec(markdown)?.[1].trim() ?? "";
  if (!YAML_NAMES.includes(language.toLowerCase())) {
    throw new Error(`only YAML is allowed, found "${language}"`);
  }
}

function parsePoint(id: string, markdown: string, file: string, report: Report): TourPoint | null {
  let parsed: { data: unknown; content: string };
  try {
    assertYamlFrontmatter(markdown);
    // Con opciones, gray-matter no usa su caché, que oculta el error en la segunda lectura.
    parsed = matter(markdown, {});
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

function hasExpectedAudioName(file: string, slug: string, id: string): boolean {
  const prefix = `audio/${slug}/${id}.`;
  return file.startsWith(prefix) && AUDIO_FILE_SUFFIX.test(file.slice(prefix.length));
}

async function loadAudio(slug: string, tourDir: string, pointIds: Set<string>, report: Report) {
  const file = "audio.json";
  const read = readFile(path.join(tourDir, file), "utf8");
  const json = await readOrReport(read, file, report, () => null);
  const entries = json === null ? null : parseJson(audioFileSchema, json, file, report);
  const audio: Record<string, AudioEntry> = {};

  for (const [id, entry] of Object.entries(entries?.points ?? {})) {
    if (!pointIds.has(id)) {
      report(file, `"${id}" is not a point of this tour`);
    } else if (!hasExpectedAudioName(entry.file, slug, id)) {
      report(file, `${id}: "${entry.file}" must be named audio/${slug}/${id}.<8 hex>.mp3 or .wav`);
    } else {
      audio[id] = entry;
    }
  }
  return audio;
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
  return { tour: { slug, ...details, points, audio }, issues };
}
