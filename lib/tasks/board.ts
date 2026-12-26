import { parseYamlFrontmatter } from "../frontmatter";

export const TASK_STATUSES = ["proposed", "todo", "doing", "review", "done", "blocked"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  dependsOn: string[];
  file: string;
}

const isTaskId = (value: unknown): value is string =>
  typeof value === "string" && /^\d{3}$/.test(value);

const isTaskStatus = (value: unknown): value is TaskStatus =>
  TASK_STATUSES.some((status) => status === value);

const byId = (a: Task, b: Task) => a.id.localeCompare(b.id);

function readFrontmatter(file: string, text: string): Record<string, unknown> {
  try {
    return parseYamlFrontmatter(text).data;
  } catch (error) {
    const reason = error instanceof Error ? error.message.split("\n")[0] : String(error);
    throw new Error(`${file}: invalid frontmatter: ${reason}`);
  }
}

export function parseTask(file: string, text: string): Task {
  const { id, title, status, depends_on: dependsOn } = readFrontmatter(file, text);

  if (!isTaskId(id)) {
    throw new Error(`${file}: id must be a quoted 3-digit string, like "001"`);
  }
  if (typeof title !== "string" || title.trim() === "") {
    throw new Error(`${file}: title must be a non-empty string`);
  }
  if (!isTaskStatus(status)) {
    throw new Error(`${file}: status must be one of ${TASK_STATUSES.join(", ")}`);
  }
  if (!Array.isArray(dependsOn) || !dependsOn.every(isTaskId)) {
    throw new Error(`${file}: depends_on must be a list of quoted 3-digit ids`);
  }

  return { id, title, status, dependsOn, file };
}

function findCycles(tasks: Task[]): string[][] {
  const tasksById = new Map(tasks.map((task) => [task.id, task]));
  const visited = new Set<string>();
  const cycles: string[][] = [];

  const visit = (id: string, path: string[]) => {
    const start = path.indexOf(id);
    if (start !== -1) {
      cycles.push([...path.slice(start), id]);
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    for (const dependency of tasksById.get(id)?.dependsOn ?? []) {
      visit(dependency, [...path, id]);
    }
  };

  for (const task of tasks) visit(task.id, []);
  return cycles;
}

export function validateBoard(tasks: Task[]): string[] {
  const problems: string[] = [];
  const fileById = new Map<string, string>();

  for (const { id, file } of tasks) {
    if (!file.startsWith(`${id}-`)) {
      problems.push(`${file}: id "${id}" does not match the filename`);
    }
    const firstFile = fileById.get(id);
    if (firstFile === undefined) fileById.set(id, file);
    else problems.push(`${file}: duplicate id "${id}", already used by ${firstFile}`);
  }

  for (const { dependsOn, file } of tasks) {
    for (const dependency of dependsOn) {
      if (!fileById.has(dependency)) {
        problems.push(`${file}: depends on "${dependency}", which does not exist`);
      }
    }
  }

  for (const cycle of findCycles(tasks)) {
    problems.push(`dependency cycle: ${cycle.join(" -> ")}`);
  }

  return problems;
}

export function readyTasks(tasks: Task[]): Task[] {
  const doneIds = new Set(tasks.filter((task) => task.status === "done").map((task) => task.id));
  return tasks
    .filter((task) => task.status === "todo" && task.dependsOn.every((id) => doneIds.has(id)))
    .sort(byId);
}

export function formatBoard(tasks: Task[]): string {
  return TASK_STATUSES.map((status) => {
    const rows = tasks
      .filter((task) => task.status === status)
      .sort(byId)
      .map((task) => `  ${task.id}  ${task.title}`);
    return [status, ...(rows.length > 0 ? rows : ["  -"])].join("\n");
  }).join("\n\n");
}
