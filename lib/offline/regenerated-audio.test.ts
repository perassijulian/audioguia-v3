import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { createFakeProvider } from "../audio/fake";
import { runGenerateAudio } from "../audio/generate";
import { createOfflineTour } from "../browser/offline-tour";
import { liveTourVersion, toLiveTourData } from "../content/live-tour";
import { loadTour } from "../content/load";
import { FakeCaches } from "./fake-caches";
import { fakePage } from "./fake-page";
import { livePathFor, manifestPathFor } from "./files";
import { createResponder } from "./responder";

const FIXTURE = path.join(import.meta.dirname, "../content/__fixtures_published__");
const ORIGIN = "https://guia.test";
const POINT = "01-faro";

let root: string;

const at = (file: string) => path.join(root, file);

/** Genera lo que falte. Cada toma del mismo guion dura igual y suena distinto. */
const generate = (take: number) =>
  runGenerateAudio(["faro"], {
    root,
    env: { ELEVENLABS_API_KEY: "clave-inventada" },
    date: "2026-12-26",
    print: () => {},
    printError: (text) => {
      throw new Error(text);
    },
    ask: async () => "si",
    createProvider: () => ({
      async synthesize(text, voice) {
        const mp3 = await createFakeProvider().synthesize(text, voice);
        mp3[mp3.length - 1] = take;
        return mp3;
      },
    }),
  });

/** El sitio con lo que hay ahora en el repo. */
async function publish() {
  const { tour } = await loadTour("faro", at("content/tours"));
  const data = toLiveTourData(tour!, false);
  const version = liveTourVersion(data);
  const audios = await Promise.all(
    tour!.points.map(async ({ id }) => {
      const { file } = tour!.audio[id];
      return { url: `/${file}`, body: new Uint8Array(await readFile(at(`public/${file}`))) };
    }),
  );
  const files = audios.map(({ url, body }) => ({ url, bytes: body.length }));
  const site = new Map<string, () => Response>([
    [livePathFor("faro"), () => new Response(fakePage({ version, data: JSON.stringify(data) }))],
    [manifestPathFor("faro"), () => Response.json({ version, files })],
    ...audios.map(({ url, body }): [string, () => Response] => [url, () => new Response(body)]),
  ]);
  const audioSrc = `/${tour!.audio[POINT].file}`;
  return { site, audioSrc, openPage: { version, urls: files.map(({ url }) => url) } };
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "regenerated-"));
  await cp(path.join(FIXTURE, "tours"), at("content/tours"), { recursive: true });
  await cp(path.join(FIXTURE, "public"), at("public"), { recursive: true });
  const config = {
    voice: "voz-nueva",
    model: "modelo-nuevo",
    settings: {},
    budgetUsd: 15,
    subscriptionPaidUsd: 0,
    pricing: {
      source: "https://example.com/precios",
      checkedOn: "2026-12-26",
      usdPer1000Characters: { "modelo-nuevo": 0.1 },
    },
  };
  await writeFile(at("content/voice.json"), JSON.stringify(config));
  await writeFile(at("content/voice-spend.json"), JSON.stringify({ charges: [] }));
});

afterEach(() => rm(root, { recursive: true, force: true }));

it("an audio paid again for the same script replaces the one that was downloaded", async () => {
  await generate(1);
  let published = await publish();
  const caches = new FakeCaches().asCacheStorage();
  const offline = createOfflineTour("faro", {
    origin: ORIGIN,
    caches,
    fetch: async (url) =>
      published.site.get(url.slice(ORIGIN.length))?.() ?? new Response("", { status: 404 }),
    isShared: async () => false,
  });
  const save = () => offline.save(published.openPage, () => {}, new AbortController().signal);
  /** El último byte de lo que contesta el worker, sin conexión. */
  const heard = async () => {
    const respond = createResponder({
      origin: ORIGIN,
      caches,
      fetch: async () => {
        throw new TypeError("offline");
      },
    });
    const response = await respond(new Request(ORIGIN + published.audioSrc));
    return new Uint8Array(await response!.arrayBuffer()).at(-1);
  };
  expect(await save()).toBe("ready");
  expect(await heard()).toBe(1);

  await rm(at(`public${published.audioSrc}`));
  await generate(2);
  published = await publish();
  expect(await offline.check(published.openPage)).toBe("stale");
  expect(await save()).toBe("ready");
  expect(await heard()).toBe(2);
});
