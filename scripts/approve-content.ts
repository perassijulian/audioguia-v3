import { writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";
import { runReview } from "../lib/content/approval-review";
import { listTourSlugs, loadTour } from "../lib/content/load";
import { formatIssue } from "../lib/content/validate";

const localDate = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

function openPrompt() {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const closed = new Promise<null>((resolve) => prompt.once("close", () => resolve(null)));
  const ask = (question: string) =>
    Promise.race([new Promise<string>((resolve) => prompt.question(question, resolve)), closed]);
  return { ask, close: () => prompt.close() };
}

async function main(args: string[]): Promise<number> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error("La aprobación necesita una terminal interactiva: la hace una persona.");
    return 1;
  }

  const slugs = await listTourSlugs();
  const [slug] = args;
  if (args.length !== 1 || !slugs.includes(slug)) {
    console.error(`Uso: pnpm content:approve <slug>\nRecorridos: ${slugs.join(", ")}`);
    return 1;
  }

  const { tour, issues } = await loadTour(slug);
  if (!tour || issues.length > 0) {
    console.error(["Primero corregí el contenido:", ...issues.map(formatIssue)].join("\n"));
    return 1;
  }

  const file = path.join(process.cwd(), "content/tours", slug, "approvals.json");
  const { ask, close } = openPrompt();
  try {
    const isComplete = await runReview(tour, {
      date: localDate(),
      print: (text) => console.log(text),
      ask,
      save: (approvals) => writeFile(file, `${JSON.stringify(approvals, null, 2)}\n`),
    });
    console.log(isComplete ? "\nTodo aprobado." : "\nQuedan aprobaciones pendientes.");
    return isComplete ? 0 : 1;
  } finally {
    close();
  }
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
