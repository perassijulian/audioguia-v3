import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { listVisibleTours, showDrafts } from "./visibility";

describe("showDrafts", () => {
  it("hides drafts in production", () => {
    expect(showDrafts({ VERCEL_ENV: "production" })).toBe(false);
  });

  it.each([{ VERCEL_ENV: "preview" }, { VERCEL_ENV: "development" }, {}])(
    "shows drafts with %o",
    (env) => {
      expect(showDrafts(env)).toBe(true);
    },
  );
});

describe("listVisibleTours", () => {
  let contentDir: string;

  beforeEach(async () => {
    contentDir = await mkdtemp(path.join(tmpdir(), "visibility-"));
    await cp(path.join(import.meta.dirname, "__fixtures__"), contentDir, { recursive: true });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await rm(contentDir, { recursive: true, force: true });
  });

  const breakPoint = () => writeFile(path.join(contentDir, "ok/points/01-uno.md"), "sin datos");

  const replaceIn = async (file: string, from: string, to: string) => {
    const target = path.join(contentDir, "ok", file);
    const text = await readFile(target, "utf8");
    expect(text).toContain(from);
    await writeFile(target, text.replace(from, to));
  };

  it("lists drafts outside production", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect((await listVisibleTours(contentDir)).map((tour) => tour.slug)).toEqual(["ok"]);
  });

  it("does not list drafts in production", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(await listVisibleTours(contentDir)).toEqual([]);
  });

  it("throws when a visible tour has issues", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await breakPoint();
    await expect(listVisibleTours(contentDir)).rejects.toThrow("points/01-uno.md");
  });

  it("throws when a visible draft has overlapping radii", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    await replaceIn("points/02-dos.md", "-68.3060", "-68.3045");
    await expect(listVisibleTours(contentDir)).rejects.toThrow("overlap");
  });

  it("throws in production when a tour is published", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await replaceIn("tour.json", '"draft"', '"published"');
    await expect(listVisibleTours(contentDir)).rejects.toThrow(
      "published tours are not supported until task 016",
    );
  });

  it("ignores the issues of a hidden draft", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await breakPoint();
    expect(await listVisibleTours(contentDir)).toEqual([]);
  });

  it("throws in production when the status cannot be read", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await writeFile(path.join(contentDir, "ok/tour.json"), "{ roto");
    await expect(listVisibleTours(contentDir)).rejects.toThrow("tour.json");
  });
});
