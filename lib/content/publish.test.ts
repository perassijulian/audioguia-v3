import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, truncate, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { distanceM } from "../geo/distance";
import type { Claim, ClaimsFile, Testimony } from "./claims";
import { approvalHash, audioHash, audioPath, reviewHash, tourApprovalHash } from "./hashes";
import { loadTour } from "./load";
import { mapImageHash, walkOf } from "./map-image";
import { publishIssues, wordCount } from "./publish";
import type { AudioEntry } from "./schema";
import { validateTour } from "./validate";
import { listVisibleTours } from "./visibility";

const FIXTURE = path.join(import.meta.dirname, "__fixtures_published__");
const REVIEWED = { note: "Nota.", date: "2026-12-26" };

const TESTIMONY: Testimony = {
  kind: "testimonio",
  account: "De noche canta un marinero en el muelle.",
  teller: "una vecina del centro",
  heardOn: "2026-08",
};

let root: string;
let contentDir: string;
let publicDir: string;

const tourPath = (file: string) => path.join(contentDir, "faro", file);

async function editJson<T>(file: string, edit: (data: T) => void) {
  const data = JSON.parse(await readFile(tourPath(file), "utf8")) as T;
  edit(data);
  await writeFile(tourPath(file), JSON.stringify(data));
}

const editTour = (changes: Record<string, unknown>) =>
  editJson<Record<string, unknown>>("tour.json", (tour) => Object.assign(tour, changes));
const editClaims = (edit: (claims: ClaimsFile) => void) => editJson("claims.json", edit);
const editAudio = (edit: (points: Record<string, AudioEntry>) => void) =>
  editJson<{ points: Record<string, AudioEntry> }>("audio.json", ({ points }) => edit(points));

const editPoint = async (id: string, from: string | RegExp, to: string) => {
  const file = tourPath(`points/${id}.md`);
  const text = await readFile(file, "utf8");
  const edited = text.replace(from, to);
  expect(edited).not.toBe(text);
  await writeFile(file, edited);
};

const setScript = (id: string, words: number) =>
  editPoint(id, /\n---\n[^]*$/, `\n---\n\n${"palabra ".repeat(words)}\n`);

/** Deja vigente el camino, en línea recta. */
const retraceRoute = async () => {
  const { tour } = await loadTour("faro", contentDir);
  const points = tour!.points.map(({ lat, lng }) => ({ lat, lng }));
  const legs = points.slice(1).map((to, i) => ({
    distanceM: distanceM(points[i], to),
    path: [points[i], to].map(({ lat, lng }) => [lat, lng]),
  }));
  await writeFile(tourPath("route.json"), JSON.stringify({ points, walkways: [], legs }));
};

/** Deja vigente la imagen del camino. */
const redrawMap = async () => {
  const { tour } = await loadTour("faro", contentDir);
  await editJson<Record<string, unknown>>("map.json", (image) => {
    image.madeWith = mapImageHash(walkOf(tour!));
  });
};

/** Deja vigentes las revisiones, para ver sola la regla que se rompió. */
const reviewEverything = async () => {
  const { tour } = await loadTour("faro", contentDir);
  await editClaims((claims) => {
    claims.reviews = Object.fromEntries(
      ["tour", ...tour!.points.map(({ id }) => id)].map((subject) => [
        subject,
        { hash: reviewHash(tour!, subject), date: "2026-12-26" },
      ]),
    );
  });
};

/** Lo mismo, y además las aprobaciones. */
const approveEverything = async () => {
  await reviewEverything();
  const { tour } = await loadTour("faro", contentDir);
  const { claims, points } = tour!;
  const approve = (hash: string) => ({ hash, date: "2026-12-26" });
  const approvals = {
    tour: approve(tourApprovalHash(tour!, claims)),
    points: Object.fromEntries(points.map((p) => [p.id, approve(approvalHash(p, claims))])),
  };
  await writeFile(tourPath("approvals.json"), JSON.stringify(approvals));
};

const generateAudio = async (id: string, changes: Partial<AudioEntry> = {}) => {
  const { tour } = await loadTour("faro", contentDir);
  const { script } = tour!.points.find((point) => point.id === id)!;
  const entry = { ...tour!.audio[id], ...changes };
  const hash = audioHash(script, entry.voice, entry.model, entry.settings);
  const fileHash = createHash("sha256").update("audio").digest("hex");
  const file = `${audioPath("faro", id, fileHash)}.mp3`;
  await writeFile(path.join(publicDir, file), "audio");
  await editAudio((points) => {
    points[id] = { ...entry, hash, file, fileHash };
  });
};

const problems = async () => {
  const { tour, issues } = await loadTour("faro", contentDir);
  const all = [...issues, ...(tour ? await validateTour(tour, { publicDir }) : [])];
  return all.map(({ path: file, message }) => `${file}: ${message}`);
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "publish-"));
  await cp(FIXTURE, root, { recursive: true });
  contentDir = path.join(root, "tours");
  publicDir = path.join(root, "public");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

describe("published tours", () => {
  it("accepts the complete fixture", async () => {
    expect(await problems()).toEqual([]);
  });

  it("does not depend on how the JSON is formatted", async () => {
    await editClaims(() => {});
    expect(await problems()).toEqual([]);
  });

  it("needs at least one point", async () => {
    await editTour({ order: [] });
    await rm(tourPath("points"), { recursive: true });
    await rm(tourPath("audio.json"));
    await rm(tourPath("route.json"));
    await rm(tourPath("map.json"));
    await editClaims((claims) => {
      claims.claims = claims.claims.filter(({ subject }) => subject === "tour");
      claims.coordinates = {};
    });
    await approveEverything();
    expect(await problems()).toEqual(["tour.json: a published tour needs at least one point"]);
  });

  it("needs the walking route", async () => {
    await rm(tourPath("route.json"));
    await redrawMap();
    expect(await problems()).toEqual([
      "route.json: a published tour needs its walking route: run pnpm content:route faro",
    ]);
  });

  it("needs a walking route that is not stale", async () => {
    await editTour({ order: ["02-muelle", "01-faro"] });
    await redrawMap();
    expect(await problems()).toEqual([expect.stringMatching(/^route\.json: .* is stale/)]);
  });

  it("needs the image of the walk", async () => {
    await rm(tourPath("map.json"));
    expect(await problems()).toEqual([
      "map.json: a published tour needs the image of its walk: run pnpm content:map faro",
    ]);
  });

  it("needs an image of the walk that is not stale", async () => {
    await retraceRoute();
    expect(await problems()).toEqual([expect.stringMatching(/^map\.json: .* is stale/)]);
  });

  it("still checks the radii", async () => {
    await editPoint("02-muelle", "-68.306", "-68.3045");
    await editClaims((claims) => {
      claims.coordinates["02-muelle"].lng = -68.3045;
    });
    await retraceRoute();
    await redrawMap();
    await approveEverything();
    expect(await problems()).toEqual([expect.stringContaining("radii overlap")]);
  });
});

describe("script length", () => {
  it.each([
    [149, false],
    [150, true],
    [300, true],
    [301, false],
  ])("%i words is valid: %s", async (words, isValid) => {
    await setScript("01-faro", words);
    await approveEverything();
    await generateAudio("01-faro");
    expect(await problems()).toEqual(
      isValid ? [] : [`points/01-faro.md: the script has ${words} words, it needs 150 to 300`],
    );
  });

  it.each([
    [420, []],
    [421, ["the script has 421 words, it needs 150 to 420"]],
  ])("the old houses tour keeps its longer maximum: %i words", async (words, expected) => {
    await setScript("01-faro", words);
    const { tour } = await loadTour("faro", contentDir);
    const issues = publishIssues({ ...tour!, slug: "casas-de-chapa-y-madera" });
    const messages = issues.map(({ message }) => message);
    expect(messages.filter((message) => message.includes("words"))).toEqual(expected);
  });

  it("counts words, not loose punctuation", () => {
    expect(wordCount("  Hola — mundo,\n\n¡en 1920!  ")).toBe(4);
    expect(wordCount("")).toBe(0);
  });

  it("does not count HTML nor invisible characters as words", () => {
    expect(wordCount("Hola <!-- una nota oculta --> <b class='x y'>mundo</b>")).toBe(2);
    expect(wordCount("Hola <!-- sin cerrar uno dos")).toBe(1);
    expect(wordCount("El <<Faro>> brilla")).toBe(3);
    expect(wordCount("Si a <b entonces sigue")).toBe(5);
    expect(wordCount("Hola \u3164 \u200b \u3164\u3164 mun\u200bdo")).toBe(2);
  });
});

describe("script text", () => {
  it.each(["<!-- nota -->", "<!-- sin cerrar", "<b>", "</b>", "<br/>", "<img src=x", "<!DOCTYPE html>", "<?php", "<<Faro>>", "a <b", "&nbsp;", "&#8203;", "&#x200B;"])(
    "rejects %s",
    async (html) => {
      await editPoint("01-faro", "en 1920.", `en 1920. ${html}`);
      await approveEverything();
      await generateAudio("01-faro");
      expect(await problems()).toContain("points/01-faro.md: the script has HTML, it must be plain text");
    },
  );

  it.each(["200b", "202e", "feff", "ad", "3164", "115f", "2800", "a0", "2028", "9", "7", "1b", "e0041"])(
    "rejects the character U+%s",
    async (code) => {
      await editPoint("01-faro", "en 1920", `en ${String.fromCodePoint(parseInt(code, 16))}1920`);
      await approveEverything();
      await generateAudio("01-faro");
      expect(await problems()).toEqual([
        `points/01-faro.md: the script has invisible or control characters: \\u{${code}}`,
      ]);
    },
  );

  it.each(["**fuerte**", "[texto](https://example.com)", "\n\n# Título\n", "\n### Otro\n", "`código`", "*muy* lindo", "Un _faro viejo_."])(
    "rejects the Markdown %j",
    async (markdown) => {
      await editPoint("01-faro", "en 1920.", `en 1920. ${markdown}`);
      await approveEverything();
      await generateAudio("01-faro");
      expect(await problems()).toEqual([
        "points/01-faro.md: the script has Markdown, it must be plain text",
      ]);
    },
  );

  it("accepts signs that are not markup", async () => {
    await editPoint("01-faro", "en 1920.", "en 1920. El #1 de Tierra & Mar [según dicen] (o casi) * 2. Son 3 * 4 * 5 y un dato* con a_b_c.");
    await approveEverything();
    await generateAudio("01-faro");
    expect(await problems()).toEqual([]);
  });

  it("accepts line breaks of any kind and a loose less-than sign", async () => {
    await editPoint("01-faro", "en 1920.", "en 1920.\r\n\r\nHace 5 < 10 grados.\n");
    await approveEverything();
    await generateAudio("01-faro");
    expect(await problems()).toEqual([]);
  });
});

describe("other texts", () => {
  const HIDDEN = "has invisible or control characters: \\u{3164}";

  it.each([
    ["title", "title: El faro", "title: El \u3164faro"],
    ["summary", "summary: Una", "summary: Una\u3164"],
  ])("rejects invisible characters in the %s of a point", async (field, from, to) => {
    await editPoint("01-faro", from, to);
    await approveEverything();
    expect(await problems()).toEqual([`points/01-faro.md: the ${field} ${HIDDEN}`]);
  });

  it.each(["title", "description"])(
    "rejects invisible characters in the %s of the tour",
    async (field) => {
      await editTour({ [field]: "Un\u3164 texto" });
      await approveEverything();
      expect(await problems()).toEqual([`tour.json: the ${field} ${HIDDEN}`]);
    },
  );

  it("rejects invisible characters in a statement", async () => {
    await editClaims((all) => {
      all.claims[1].statement = "El\u3164 faro es de 1920.";
    });
    await approveEverything();
    expect(await problems()).toEqual([
      `claims.json: 01-faro: "El\u3164 faro es de 1920." ${HIDDEN}`,
    ]);
  });
});

describe("claims", () => {
  it("needs claims in every point", async () => {
    await editClaims((claims) => {
      claims.claims = claims.claims.filter(({ subject }) => subject !== "01-faro");
    });
    await approveEverything();
    expect(await problems()).toEqual(["claims.json: 01-faro: has no claims"]);
  });

  it.each([
    ["one source that is not primary nor institutional", (all: ClaimsFile) => all.claims[1].sources.pop()],
    [
      "two sources of the same site",
      (all: ClaimsFile) => Object.assign(all.claims[1].sources[1], { url: "https://otro.example.com/b" }),
    ],
  ])("rejects a fact with %s", async (_name, edit) => {
    await editClaims(edit);
    await approveEverything();
    expect(await problems()).toEqual([
      'claims.json: 01-faro: "El faro se prendió por primera vez en 1920." needs a primary or institutional source, or two independent ones',
    ]);
  });

  it("rejects a legend with no source", async () => {
    await editClaims((all) => (all.claims[2].sources = []));
    await approveEverything();
    expect(await problems()).toEqual([
      'claims.json: 02-muelle: "En el muelle canta un marinero." needs a source',
    ]);
  });

  it("accepts a legend with only a testimony", async () => {
    await editClaims((all) => (all.claims[2].sources = [TESTIMONY]));
    await approveEverything();
    expect(await problems()).toEqual([]);
  });

  it.each<Claim["type"]>(["hecho", "disputado"])(
    "rejects a testimony in a %s that already has enough sources",
    async (type) => {
      await editClaims((all) => {
        all.claims[1].type = type;
        all.claims[1].sources.push(TESTIMONY);
      });
      expect(await problems()).toContain(
        'claims.json: claims.1.sources: a testimony can only support a "leyenda"',
      );
    },
  );

  it.each([{ status: "pendiente" }, { status: "sin-respaldo", ...REVIEWED }] as const)(
    "rejects the verdict $status in a point and in the tour",
    async (verdict) => {
      await editClaims((all) => {
        all.claims[0].verdict = verdict;
        all.claims[1].verdict = verdict;
      });
      await approveEverything();
      expect(await problems()).toEqual([
        `claims.json: tour: "El recorrido tiene dos paradas." has the verdict "${verdict.status}"`,
        `claims.json: 01-faro: "El faro se prendió por primera vez en 1920." has the verdict "${verdict.status}"`,
      ]);
    },
  );

  it("reports a claim about an unknown point", async () => {
    await editClaims((all) => (all.claims[1].subject = "09-nada"));
    expect(await problems()).toContain('claims.json: "09-nada" is not a point of this tour');
  });

  it("reports a malformed claims.json without throwing", async () => {
    await writeFile(tourPath("claims.json"), '{ "claims": 3 }');
    expect((await problems())[0]).toMatch(/^claims\.json: claims: /);
  });
});

describe("reviews", () => {
  it("needs a review of the tour and of every point", async () => {
    await editClaims((all) => (all.reviews = {}));
    expect(await problems()).toEqual([
      "claims.json: tour: was not verified",
      "claims.json: 01-faro: was not verified",
      "claims.json: 02-muelle: was not verified",
    ]);
  });

  it("asks to verify again when a claim changes under an old verdict", async () => {
    await editPoint("01-faro", "en 1920", "en 1999");
    await editClaims((all) => {
      all.claims[1].statement = "El faro se prendió por primera vez en 1999.";
    });
    await generateAudio("01-faro");
    expect(await problems()).toContain(
      "claims.json: 01-faro: changed after it was verified, verify it again",
    );
  });

  it("asks to verify the tour again when its description changes", async () => {
    await editTour({ description: "Otra" });
    expect(await problems()).toContain(
      "claims.json: tour: changed after it was verified, verify it again",
    );
  });

  it("reports a review of an unknown point", async () => {
    await editClaims((all) => (all.reviews["09-nada"] = all.reviews["01-faro"]));
    expect(await problems()).toEqual(['claims.json: "09-nada" is not a point of this tour']);
  });
});

describe("coordinates", () => {
  it.each<[string, (all: ClaimsFile) => unknown, string]>([
    ["missing", (all) => delete all.coordinates["01-faro"], "the coordinates are not in claims.json"],
    [
      "of another place",
      (all) => (all.coordinates["01-faro"].lat = -54.8),
      "the coordinates that were checked are not the ones of the point",
    ],
    [
      "with no source",
      (all) => (all.coordinates["01-faro"].sources = []),
      "the coordinates need a source",
    ],
    [
      "not checked",
      (all) => (all.coordinates["01-faro"].verdict = { status: "pendiente" }),
      'the coordinates have the verdict "pendiente"',
    ],
  ])("rejects coordinates %s", async (_name, edit, message) => {
    await editClaims(edit);
    await approveEverything();
    expect(await problems()).toEqual([`claims.json: 01-faro: ${message}`]);
  });
});

describe("approvals", () => {
  it("reports an expired approval when one word of the script changes", async () => {
    await editPoint("01-faro", "en 1920", "en 1921");
    await reviewEverything();
    await generateAudio("01-faro");
    expect(await problems()).toEqual([
      "approvals.json: 01-faro: the approval expired, the content changed",
    ]);
  });

  it.each([
    ["title", "title: El faro", "title: El farol"],
    ["summary", "summary: Una torre", "summary: Otra torre"],
  ])("expires with the %s of a point", async (_field, from, to) => {
    await editPoint("01-faro", from, to);
    await reviewEverything();
    expect(await problems()).toEqual([
      "approvals.json: 01-faro: the approval expired, the content changed",
    ]);
  });

  it("expires with the coordinates, and the audio stays valid", async () => {
    await editPoint("01-faro", "-68.304", "-68.3039");
    await editClaims((all) => (all.coordinates["01-faro"].lng = -68.3039));
    await reviewEverything();
    await retraceRoute();
    await redrawMap();
    expect(await problems()).toEqual([
      "approvals.json: 01-faro: the approval expired, the content changed",
    ]);
  });

  it("expires with a claim", async () => {
    await editClaims((all) => Object.assign(all.claims[1].sources[0], { title: "Otro diario" }));
    await reviewEverything();
    expect(await problems()).toEqual([
      "approvals.json: 01-faro: the approval expired, the content changed",
    ]);
  });

  it.each(["title", "description"])("expires with the %s of the tour", async (field) => {
    await editTour({ [field]: "Otro texto" });
    await reviewEverything();
    expect(await problems()).toEqual([
      "approvals.json: tour: the approval expired, the content changed",
    ]);
  });

  it("needs the approval of the tour and of every point", async () => {
    await rm(tourPath("approvals.json"));
    expect(await problems()).toEqual([
      "approvals.json: tour: is not approved",
      "approvals.json: 01-faro: is not approved",
      "approvals.json: 02-muelle: is not approved",
    ]);
  });

  it("reports a malformed approvals.json without throwing", async () => {
    await writeFile(tourPath("approvals.json"), '{ "points": { "01-faro": { "hash": "abc" } } }');
    expect((await problems())[0]).toMatch(/^approvals\.json: points\.01-faro\.hash: /);
  });
});

describe("audio", () => {
  it("needs the audio of every point", async () => {
    await editAudio((points) => delete points["01-faro"]);
    expect(await problems()).toEqual(["audio.json: 01-faro: has no audio"]);
  });

  it("reports old audio when the script changes", async () => {
    await editPoint("01-faro", "en 1920", "en 1921");
    await approveEverything();
    expect(await problems()).toEqual([
      "audio.json: 01-faro: the audio is old, the script or the voice changed",
    ]);
  });

  it("reports old audio when the settings change", async () => {
    await editAudio((points) => (points["01-faro"].settings = { stability: 0.9 }));
    expect(await problems()).toEqual([
      "audio.json: 01-faro: the audio is old, the script or the voice changed",
    ]);
  });

  it("rejects test tones even with the right hash", async () => {
    await generateAudio("01-faro", { voice: "test-tone" });
    expect(await problems()).toEqual(["audio.json: 01-faro: is a test tone, not a voice"]);
  });

  it("rejects the voice of the fake provider even with the right hash", async () => {
    await generateAudio("01-faro", { voice: "fake" });
    expect(await problems()).toEqual(["audio.json: 01-faro: was made by the fake provider, not a voice"]);
  });

  it("rejects an MP3 replaced under the same name", async () => {
    const { tour } = await loadTour("faro", contentDir);
    const { file } = tour!.audio["01-faro"];
    await writeFile(path.join(publicDir, file), "otro audio");
    expect(await problems()).toEqual([
      `audio.json: 01-faro: ${file} is not the file that was generated, its content changed`,
    ]);
  });

  it("needs the file in public/", async () => {
    const { tour } = await loadTour("faro", contentDir);
    await truncate(path.join(publicDir, tour!.audio["01-faro"].file));
    expect(await problems()).toEqual([expect.stringMatching(/^audio\.json: 01-faro: .* missing or empty/)]);
  });
});

describe("image", () => {
  const image = {
    src: "images/faro/portada.png",
    alt: "Dibujo de un faro",
    license: "CC0",
    credit: "Proyecto",
  };

  it.each([
    "/images/faro/portada.png",
    "../public/images/faro/portada.png",
    "images/../images/faro/portada.png",
    "./images/faro/portada.png",
    "https://example.com/portada.png",
    "//example.com/portada.png",
    "images\\faro\\portada.png",
    "images/faro/portada.png?v=1",
    "images/faro/portada.svg",
    "images/faro/portada.pdf",
    "images/faro/portada",
  ])("rejects the path %s", async (src) => {
    await editTour({ image: { ...image, src } });
    expect(await problems()).toEqual([expect.stringMatching(/^tour\.json: image\.src: .*public\//)]);
  });

  it.each(["draft", "published"])("needs the file to exist in a %s", async (status) => {
    await editTour({ status, image: { ...image, src: "images/faro/nada.png" } });
    expect(await problems()).toEqual([
      "tour.json: image: images/faro/nada.png is missing or empty in public/",
    ]);
  });

  it.each([undefined, "  "])("needs its own alternative text, not %j", async (alt) => {
    await editTour({ image: { ...image, alt } });
    expect(await problems()).toEqual([expect.stringContaining("tour.json: image.alt: ")]);
  });
});

describe("drafts and the build", () => {
  const breakEverything = async () => {
    await setScript("01-faro", 3);
    await editClaims((all) => {
      all.claims[1].sources = [];
      all.coordinates = {};
    });
    await rm(tourPath("approvals.json"));
  };

  it("lets a draft be incomplete", async () => {
    await breakEverything();
    await editTour({ status: "draft" });
    expect(await problems()).toEqual([]);
  });

  it("makes the production build fail with an incomplete published tour", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await breakEverything();
    await expect(listVisibleTours(contentDir)).rejects.toThrow(
      "faro: approvals.json: 01-faro: is not approved",
    );
  });
});
