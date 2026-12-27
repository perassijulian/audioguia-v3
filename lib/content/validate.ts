import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { distanceM } from "../geo/distance";
import { fileHash } from "./hashes";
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

async function isNonEmptyFile(file: string): Promise<boolean> {
  try {
    const stats = await stat(file);
    return stats.isFile() && stats.size > 0;
  } catch {
    return false;
  }
}

async function findBrokenAudio(tour: Tour, publicDir: string): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const report = (message: string) =>
    issues.push({ tour: tour.slug, path: "audio.json", message });

  for (const [id, entry] of Object.entries(tour.audio)) {
    const file = path.join(publicDir, entry.file);
    if (!(await isNonEmptyFile(file))) {
      report(`${id}: ${entry.file} is missing or empty in public/`);
    } else if (fileHash(await readFile(file)) !== entry.fileHash) {
      report(`${id}: ${entry.file} is not the file that was generated, its content changed`);
    }
  }
  return issues;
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
    ...(await findBrokenAudio(tour, publicDir)),
    ...(await findMissingImage(tour, publicDir)),
    ...(tour.status === "published" ? publishIssues(tour) : []),
  ];
}

export const formatIssue = ({ tour, path: file, message }: ContentIssue) =>
  [tour, file, message].map(visible).join(": ");
