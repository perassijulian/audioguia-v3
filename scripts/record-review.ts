import { writeFile } from "node:fs/promises";
import path from "node:path";
import { listTourSlugs, loadTour } from "../lib/content/load";
import { expiredApprovals, recordReviews } from "../lib/content/record-reviews";
import { formatIssue } from "../lib/content/validate";
import { visible } from "../lib/content/visible";
import { localDate } from "./local-date";

const listed = (subjects: string[]) => subjects.join(", ") || "ninguna";

async function main(args: string[]): Promise<number> {
  const slugs = await listTourSlugs();
  const [slug] = args;
  if (args.length !== 1 || !slugs.includes(slug)) {
    console.error(`Uso: pnpm content:review <slug>\nRecorridos: ${slugs.map(visible).join(", ")}`);
    return 1;
  }

  const loaded = await loadTour(slug);
  if (!loaded.tour || loaded.issues.length > 0) {
    console.error(["Primero corregí el contenido:", ...loaded.issues.map(formatIssue)].join("\n"));
    return 1;
  }

  const { claims, recorded, issues } = recordReviews(loaded.tour, localDate());
  if (recorded.length > 0) {
    const file = path.join(process.cwd(), "content/tours", slug, "claims.json");
    await writeFile(file, `${JSON.stringify(claims, null, 2)}\n`);
  }
  console.log(`Revisiones registradas: ${listed(recorded)}`);
  console.log(`Aprobaciones vencidas: ${listed(expiredApprovals(loaded.tour))}`);
  if (issues.length === 0) return 0;
  console.error(["Sin registrar:", ...issues.map(formatIssue)].join("\n"));
  return 1;
}

main(process.argv.slice(2)).then(
  (exitCode) => {
    process.exitCode = exitCode;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
