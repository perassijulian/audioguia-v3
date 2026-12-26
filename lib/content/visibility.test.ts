import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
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
