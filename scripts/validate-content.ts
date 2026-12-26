import path from "node:path";
import { listTourSlugs, loadTour } from "../lib/content/load";
import { formatIssue, validateTour } from "../lib/content/validate";

async function main(): Promise<number> {
  const publicDir = path.join(process.cwd(), "public");
  const slugs = await listTourSlugs();
  let issueCount = 0;

  for (const slug of slugs) {
    const { tour, issues } = await loadTour(slug);
    if (tour) issues.push(...(await validateTour(tour, { publicDir })));
    for (const issue of issues) console.error(formatIssue(issue));
    issueCount += issues.length;
  }

  if (issueCount > 0) return 1;
  console.log(`${slugs.length} tours, no problems`);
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
