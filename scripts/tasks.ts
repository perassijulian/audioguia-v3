import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { formatBoard, parseTask, readyTasks, type Task, validateBoard } from "../lib/tasks/board";

const TASKS_DIR = "tasks";
const OPTIONS = ["--check", "--ready"];

function loadBoard(): { tasks: Task[]; problems: string[] } {
  const tasks: Task[] = [];
  const parseProblems: string[] = [];

  for (const file of readdirSync(TASKS_DIR).filter((name) => name.endsWith(".md")).sort()) {
    try {
      tasks.push(parseTask(file, readFileSync(path.join(TASKS_DIR, file), "utf8")));
    } catch (error) {
      parseProblems.push(error instanceof Error ? error.message : String(error));
    }
  }

  return { tasks, problems: [...parseProblems, ...validateBoard(tasks)] };
}

function main(args: string[]): number {
  const unknown = args.filter((arg) => !OPTIONS.includes(arg));
  if (unknown.length > 0 || args.length > 1) {
    console.error(`Unexpected arguments: ${args.join(" ")}. Usage: pnpm tasks [--check | --ready]`);
    return 1;
  }

  const { tasks, problems } = loadBoard();
  if (problems.length > 0) {
    console.error(problems.join("\n"));
    return 1;
  }

  if (args[0] === "--check") {
    console.log(`${tasks.length} tasks, no problems`);
  } else if (args[0] === "--ready") {
    for (const task of readyTasks(tasks)) {
      console.log(`${task.id}  ${task.title}  (${TASKS_DIR}/${task.file})`);
    }
  } else {
    console.log(formatBoard(tasks));
  }
  return 0;
}

process.exitCode = main(process.argv.slice(2));
