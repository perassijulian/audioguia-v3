import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { distanceM } from "../geo/distance";
import { fileHash } from "./hashes";
import { currentMapImage, MAP_FILE, mapImagePath } from "./map-image";
import { publishIssues } from "./publish";
import type { ContentIssue, Tour } from "./schema";
import { visible } from "./visible";
import { currentRoute, ROUTE_FILE } from "./walking-route";

function findOverlaps({ slug, points }: Tour): ContentIssue[] {
  return points.flatMap((a, i) =>
    points.slice(i + 1).flatMap((b) => {
      const distance = distanceM(a, b);
      const radii = a.radiusM + b.radiusM;
      if (distance > radii) return [];
      return {
        tour: slug,
        path: `points/${b.id}.md`,
        message: `radii overlap: ${a.id} and ${b.id} are ${distance.toFixed(1)} m apart, their radii add up to ${radii} m`,
      };
    }),
  );
}

function findStaleRoute(tour: Tour): ContentIssue[] {
  if (tour.route === null || currentRoute(tour) !== null) return [];
  const message = `the walking route is stale, the points or the confirmed walkways changed: run pnpm content:route ${tour.slug}`;
  return [{ tour: tour.slug, path: ROUTE_FILE, message }];
}

function findStaleMapImage(tour: Tour): ContentIssue[] {
  if (tour.mapImage === null || currentMapImage(tour) !== null) return [];
  const message = `the image of the walk is stale, the points or the route changed: run pnpm content:map ${tour.slug}`;
  return [{ tour: tour.slug, path: MAP_FILE, message }];
}

async function isNonEmptyFile(file: string): Promise<boolean> {
  try {
    const stats = await stat(file);
    return stats.isFile() && stats.size > 0;
  } catch {
    return false;
  }
}

async function generatedFileProblem(
  publicDir: string,
  file: string,
  savedHash: string,
): Promise<string | null> {
  const fullPath = path.join(publicDir, file);
  if (!(await isNonEmptyFile(fullPath))) return `${file} is missing or empty in public/`;
  if (fileHash(await readFile(fullPath)) === savedHash) return null;
  return `${file} is not the file that was generated, its content changed`;
}

async function findBrokenAudio(tour: Tour, publicDir: string): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  for (const [id, entry] of Object.entries(tour.audio)) {
    const problem = await generatedFileProblem(publicDir, entry.file, entry.fileHash);
    if (problem === null) continue;
    issues.push({ tour: tour.slug, path: "audio.json", message: `${id}: ${problem}` });
  }
  return issues;
}

export async function findBrokenMapImage(
  { slug, mapImage }: Tour,
  publicDir: string,
): Promise<ContentIssue[]> {
  if (mapImage === null) return [];
  const problem = await generatedFileProblem(publicDir, mapImagePath(slug), mapImage.fileHash);
  return problem === null ? [] : [{ tour: slug, path: MAP_FILE, message: problem }];
}

async function findMissingImage(tour: Tour, publicDir: string): Promise<ContentIssue[]> {
  if (!tour.image || (await isNonEmptyFile(path.join(publicDir, tour.image.src)))) return [];
  const message = `image: ${tour.image.src} is missing or empty in public/`;
  return [{ tour: tour.slug, path: "tour.json", message }];
}

export async function validateTour(
  tour: Tour,
  { publicDir }: { publicDir: string },
): Promise<ContentIssue[]> {
  return [
    ...findOverlaps(tour),
    ...findStaleRoute(tour),
    ...findStaleMapImage(tour),
    ...(await findBrokenAudio(tour, publicDir)),
    ...(await findBrokenMapImage(tour, publicDir)),
    ...(await findMissingImage(tour, publicDir)),
    ...(tour.status === "published" ? publishIssues(tour) : []),
  ];
}

export const formatIssue = ({ tour, path: file, message }: ContentIssue) =>
  [tour, file, message].map(visible).join(": ");
