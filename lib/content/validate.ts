import { stat } from "node:fs/promises";
import path from "node:path";
import { distanceM } from "../geo/distance";
import { publishIssues } from "./publish";
import type { ContentIssue, Tour } from "./schema";
import { visible } from "./visible";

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

async function isNonEmptyFile(file: string): Promise<boolean> {
  try {
    const stats = await stat(file);
    return stats.isFile() && stats.size > 0;
  } catch {
    return false;
  }
}

async function findMissingAudio(tour: Tour, publicDir: string): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  for (const [id, { file }] of Object.entries(tour.audio)) {
    if (await isNonEmptyFile(path.join(publicDir, file))) continue;
    issues.push({
      tour: tour.slug,
      path: "audio.json",
      message: `${id}: ${file} is missing or empty in public/`,
    });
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
    ...(await findMissingAudio(tour, publicDir)),
    ...(await findMissingImage(tour, publicDir)),
    ...(tour.status === "published" ? publishIssues(tour) : []),
  ];
}

export const formatIssue = ({ tour, path: file, message }: ContentIssue) =>
  [tour, file, message].map(visible).join(": ");
