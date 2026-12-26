// Runs after `next build`: checks that the list of files of each tour matches what was built.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { liveTourVersion, toLiveTourData } from "../lib/content/live-tour";
import { listVisibleTours, showDrafts } from "../lib/content/visibility";
import { filePathsIn, hasEveryFile, livePathFor, manifestPathFor } from "../lib/offline/files";
import type { OfflineManifest } from "../lib/offline/files";
import { listOfflineFiles } from "../lib/offline/list-files";

const ANY_ORIGIN = "https://localhost";

async function main(): Promise<number> {
  const root = process.cwd();
  const staticDir = path.join(root, ".next/static");
  const readBuilt = (file: string) => readFile(path.join(root, ".next/server/app", file), "utf8");
  const problems: string[] = [];

  const workers = await readdir(path.join(staticDir, "service-worker"));
  if (workers.length === 0) problems.push("the service-worker folder is empty");

  const tours = await listVisibleTours();
  for (const tour of tours) {
    const html = await readBuilt(`${livePathFor(tour.slug)}.html`);
    const list = await readBuilt(`${manifestPathFor(tour.slug)}.body`);
    const manifest = JSON.parse(list) as OfflineManifest;
    const files = await listOfflineFiles(tour, { staticDir, publicDir: path.join(root, "public") });

    const version = liveTourVersion(toLiveTourData(tour, showDrafts()));

    if (list !== JSON.stringify({ version, files })) {
      problems.push(`${tour.slug}: the list differs from the build`);
    }
    if (!html.includes(version)) {
      problems.push(`${tour.slug}: the page has other data than the list`);
    }
    if (!hasEveryFile(manifest, filePathsIn(html), ANY_ORIGIN)) {
      problems.push(`${tour.slug}: the page uses files that are not in the list`);
    }
  }

  for (const problem of problems) console.error(problem);
  if (problems.length > 0) return 1;
  console.log(`${tours.length} tours can be saved for offline use`);
  return 0;
}

main().then(
  (exitCode) => {
    process.exitCode = exitCode;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
