import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatBoard,
  parseTask,
  readyTasks,
  TASK_STATUSES,
  type Task,
  type TaskStatus,
  validateBoard,
} from "./board";

const md = (front: string) => `---\n${front}\n---\n\n## Contexto\n\nTexto.\n`;

const task = (id: string, status: TaskStatus = "todo", dependsOn: string[] = []): Task => ({
  id,
  title: `Tarea ${id}`,
  status,
  dependsOn,
  file: `${id}-x.md`,
});

describe("parseTask", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("parses a task", () => {
    const text = md('id: "003"\ntitle: X\nstatus: todo\ndepends_on: ["001"]');
    expect(parseTask("003-x.md", text)).toEqual({
      id: "003",
      title: "X",
      status: "todo",
      dependsOn: ["001"],
      file: "003-x.md",
    });
  });

  it("rejects an unquoted numeric id", () => {
    const text = md("id: 3\ntitle: X\nstatus: todo\ndepends_on: []");
    expect(() => parseTask("003-x.md", text)).toThrow(/003-x\.md.*\bid\b/);
  });

  it("rejects an unknown status", () => {
    const text = md('id: "003"\ntitle: X\nstatus: wip\ndepends_on: []');
    expect(() => parseTask("003-x.md", text)).toThrow(/003-x\.md.*\bstatus\b/);
  });

  it.each(["---js", "--- js", "---JS", "---javascript", "---\rjs", "\uFEFF---js", "---json"])(
    "rejects frontmatter opened with %j and does not run it",
    (opening) => {
      vi.stubGlobal("frontmatterRan", false);
      const text = `${opening}\n(globalThis.frontmatterRan = true, { id: "003", title: "X", status: "todo", depends_on: [] })\n---\n`;
      let message = "";
      try {
        parseTask("003-x.md", text);
      } catch (error) {
        message = String(error);
      }
      expect(globalThis).toHaveProperty("frontmatterRan", false);
      expect(message).toMatch(/003-x\.md: invalid frontmatter: .*YAML/);
    },
  );

  it("accepts frontmatter marked as YAML", () => {
    const text = md('id: "003"\ntitle: X\nstatus: todo\ndepends_on: []').replace("---", "---yaml");
    expect(parseTask("003-x.md", text).id).toBe("003");
  });
});

describe("validateBoard", () => {
  it("reports an id that does not match the filename", () => {
    const problems = validateBoard([{ ...task("004"), file: "003-x.md" }]);
    expect(problems).toEqual([expect.stringContaining("003-x.md")]);
  });

  it("reports duplicate ids", () => {
    const problems = validateBoard([task("001"), { ...task("001"), file: "001-y.md" }]);
    expect(problems).toEqual([expect.stringContaining("duplicate")]);
  });

  it("reports a missing dependency", () => {
    const problems = validateBoard([task("002", "todo", ["009"])]);
    expect(problems).toEqual([expect.stringContaining("009")]);
  });

  it("reports a cycle", () => {
    const problems = validateBoard([task("001", "todo", ["002"]), task("002", "todo", ["001"])]);
    expect(problems).toEqual([expect.stringContaining("cycle")]);
  });

  it("reports a self dependency as a cycle", () => {
    const problems = validateBoard([task("001", "todo", ["001"])]);
    expect(problems).toEqual([expect.stringContaining("cycle")]);
  });
});

describe("readyTasks", () => {
  it("returns only todo tasks whose dependencies are all done", () => {
    const board = [
      task("001", "done"),
      task("002", "todo", ["001"]),
      task("003", "todo", ["002"]),
      task("004", "proposed"),
    ];
    expect(readyTasks(board).map((t) => t.id)).toEqual(["002"]);
  });

  it.each(TASK_STATUSES.filter((status) => status !== "done"))(
    "does not count a dependency in %s as done",
    (status) => {
      const board = [task("001", status), task("002", "todo", ["001"])];
      expect(readyTasks(board).map((t) => t.id)).not.toContain("002");
    },
  );

  it("sorts by id", () => {
    const board = [task("003"), task("001"), task("002")];
    expect(readyTasks(board).map((t) => t.id)).toEqual(["001", "002", "003"]);
  });
});

describe("formatBoard", () => {
  it("groups tasks under the six statuses, in order", () => {
    const board = TASK_STATUSES.map((status, i) => task(`00${i + 1}`, status)).reverse();
    const lines = formatBoard(board).split("\n");
    expect(lines.filter((line) => /^\w/.test(line))).toEqual([...TASK_STATUSES]);
    TASK_STATUSES.forEach((status, i) => {
      expect(lines[lines.indexOf(status) + 1]).toContain(`00${i + 1}`);
    });
  });

  it("sorts the tasks of each status by id", () => {
    const lines = formatBoard([task("003"), task("001"), task("002")]).split("\n");
    const start = lines.indexOf("todo") + 1;
    expect(lines.slice(start, start + 3)).toEqual([
      "  001  Tarea 001",
      "  002  Tarea 002",
      "  003  Tarea 003",
    ]);
  });
});
