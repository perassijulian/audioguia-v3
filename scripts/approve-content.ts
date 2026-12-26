import { writeFile } from "node:fs/promises";
import path from "node:path";
import { runReview } from "../lib/content/approval-review";
import { listTourSlugs, loadTour } from "../lib/content/load";
import { formatIssue } from "../lib/content/validate";
import { visible } from "../lib/content/visible";
import { askFresh } from "./prompt";

const localDate = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

async function main(args: string[]): Promise<number> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("La aprobación necesita una terminal interactiva: la hace una persona.");
    return 1;
  }

  const slugs = await listTourSlugs();
  const [slug] = args;
  if (args.length !== 1 || !slugs.includes(slug)) {
    console.error(`Uso: pnpm content:approve <slug>\nRecorridos: ${slugs.map(visible).join(", ")}`);
    return 1;
  }

  const { tour, issues } = await loadTour(slug);
  if (!tour || issues.length > 0) {
    console.error(["Primero corregí el contenido:", ...issues.map(formatIssue)].join("\n"));
    return 1;
  }

  const file = path.join(process.cwd(), "content/tours", slug, "approvals.json");
  const isComplete = await runReview(tour, {
    date: localDate(),
    print: (text) => console.log(text),
    ask: (question) => askFresh(question, { input: process.stdin, output: process.stdout }),
    save: (approvals) => writeFile(file, `${JSON.stringify(approvals, null, 2)}\n`),
  });
  console.log(isComplete ? "\nTodo aprobado." : "\nQuedan aprobaciones pendientes.");
  return isComplete ? 0 : 1;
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
