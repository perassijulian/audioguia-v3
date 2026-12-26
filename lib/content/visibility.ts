import path from "node:path";
import { listTourSlugs, loadTour } from "./load";
import type { Tour } from "./schema";
import { formatIssue, validateTour } from "./validate";

export function showDrafts(
  env: { VERCEL_ENV?: string } = { VERCEL_ENV: process.env.VERCEL_ENV },
): boolean {
  return env.VERCEL_ENV !== "production";
}

export async function listVisibleTours(contentDir?: string): Promise<Tour[]> {
  const publicDir = path.join(process.cwd(), "public");
  const visible: Tour[] = [];

  for (const slug of await listTourSlugs(contentDir)) {
    const { tour, issues } = await loadTour(slug, contentDir);
    if (tour?.status === "draft" && !showDrafts()) continue;

    const allIssues = [...issues, ...(tour ? await validateTour(tour, { publicDir }) : [])];
    if (allIssues.length > 0) {
      throw new Error(`Invalid tour content:\n${allIssues.map(formatIssue).join("\n")}`);
    }
    if (tour) visible.push(tour);
  }

  return visible;
}
