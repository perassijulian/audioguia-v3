import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { approvalHash, fileHash, reviewHash } from "../content/hashes";
import { loadTour } from "../content/load";
import type { AudioEntry } from "../content/schema";
import { validateTour } from "../content/validate";
import { createFakeProvider } from "./fake";
import { runGenerateAudio } from "./generate";
import { ProviderError, type VoiceConfig, type VoiceProvider } from "./provider";

const FIXTURE = path.join(import.meta.dirname, "../content/__fixtures_published__");
const KEY = "clave-inventada-0123456789abcdef";
const CONFIG = {
  voice: "voz-nueva",
  model: "modelo-nuevo",
  settings: { stability: 0.5 },
  budgetUsd: 15,
  subscriptionPaidUsd: 6,
  pricing: {
    source: "https://example.com/precios",
    checkedOn: "2026-12-26",
    usdPer1000Characters: { "modelo-nuevo": 0.1 },
  },
};

interface Charge {
  point: string;
  characters: number;
  costUsd: number;
  outcome: string;
  fileHash?: string;
}

let root: string;
let output: string[];
let synthesize: ReturnType<typeof vi.fn<VoiceProvider["synthesize"]>>;

const at = (file: string) => path.join(root, file);
const readJson = async (file: string) => JSON.parse(await readFile(at(file), "utf8"));
const writeJson = (file: string, data: unknown) => writeFile(at(file), JSON.stringify(data));
const audioPoints = async (): Promise<Record<string, AudioEntry>> =>
  (await readJson("content/tours/faro/audio.json")).points;
const charges = async (): Promise<Charge[]> => (await readJson("content/voice-spend.json")).charges;
const setConfig = (changes: Record<string, unknown>) =>
  writeJson("content/voice.json", { ...CONFIG, ...changes });
const spend = (costUsd: number) =>
  writeJson("content/voice-spend.json", {
    charges: [
      {
        id: "3f2c1f0e-7a54-4f0e-9d8f-0f8a2b1c3d4e",
        date: "2026-12-26",
        tour: "otro",
        point: "01-uno",
        hash: "0".repeat(64),
        voice: "v",
        model: "m",
        characters: 10,
        costUsd,
        outcome: "generated",
        fileHash: "0".repeat(64),
      },
    ],
  });

const run = (
  args: string[] = ["faro"],
  {
    env = { ELEVENLABS_API_KEY: KEY },
    ask,
  }: { env?: Record<string, string>; ask?: () => Promise<string | null> } = {},
) =>
  runGenerateAudio(args, {
    root,
    env,
    date: "2026-12-26",
    print: (text) => output.push(text),
    printError: (text) => output.push(text),
    ask: ask ?? null,
    createProvider: () => ({ synthesize }),
  });

/** Los audios del fixture no tienen cargo: al reemplazar su entrada, parecen pagos sin registrar. */
const removeFixtureAudio = async () => {
  await rm(at("content/tours/faro/audio.json"));
  await rm(at("public/audio/faro"), { recursive: true });
};

const shown = () => output.join("\n");

const editPoint = async (id: string, from: string, to: string) => {
  const file = at(`content/tours/faro/points/${id}.md`);
  const text = await readFile(file, "utf8");
  expect(text).toContain(from);
  await writeFile(file, text.replace(from, to));
};

const validationIssues = async () => {
  const { tour, issues } = await loadTour("faro", at("content/tours"));
  return [...issues, ...(await validateTour(tour!, { publicDir: at("public") }))];
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "generate-"));
  await cp(path.join(FIXTURE, "tours"), at("content/tours"), { recursive: true });
  await cp(path.join(FIXTURE, "public"), at("public"), { recursive: true });
  await setConfig({});
  await writeJson("content/voice-spend.json", { charges: [] });
  output = [];
  synthesize = vi.fn(createFakeProvider().synthesize);
});

afterEach(() => rm(root, { recursive: true, force: true }));

describe("generating", () => {
  it("writes audio that can be published and records what it cost", async () => {
    expect(await run()).toBe(0);
    expect(await validationIssues()).toEqual([]);

    const { tour } = await loadTour("faro", at("content/tours"));
    const points = await audioPoints();
    expect(Object.keys(points)).toEqual(["01-faro", "02-muelle"]);
    for (const { id, script } of tour!.points) {
      expect(points[id]).toMatchObject({
        voice: "voz-nueva",
        model: "modelo-nuevo",
        settings: { stability: 0.5 },
        durationS: expect.closeTo(script.length / 15, 1),
      });
      expect(points[id].file).toBe(`audio/faro/${id}.${points[id].fileHash.slice(0, 8)}.mp3`);
      expect(synthesize).toHaveBeenCalledWith(script, {
        voice: "voz-nueva",
        model: "modelo-nuevo",
        settings: { stability: 0.5 },
      });
    }
    expect(await charges()).toEqual(
      tour!.points.map(({ id, script }) =>
        expect.objectContaining({
          tour: "faro",
          point: id,
          characters: script.length,
          costUsd: expect.closeTo(script.length / 10_000, 6),
          outcome: "generated",
          fileHash: points[id].fileHash,
        }),
      ),
    );
    const files = await readdir(at("public/audio/faro"));
    expect(files.filter((name) => !name.endsWith(".mp3"))).toEqual([]);
  });

  it("does nothing the second time", async () => {
    await run();
    const before = [await audioPoints(), await charges()];
    synthesize.mockClear();
    // Sin clave: si no hay nada para generar, no hace falta.
    expect(await run(["faro"], { env: {} })).toBe(0);
    expect(synthesize).not.toHaveBeenCalled();
    expect([await audioPoints(), await charges()]).toEqual(before);
  });

  it("generates only the point whose file is missing", async () => {
    await removeFixtureAudio();
    await run();
    synthesize.mockClear();
    await rm(at(`public/${(await audioPoints())["02-muelle"].file}`));

    expect(await run(["faro", "--dry-run"])).toBe(0);
    expect(shown()).toMatch(/02-muelle: .*ya hay 1 cargo por este mismo audio/);
    expect(await run()).toBe(1);
    expect(shown()).toContain("terminal interactiva");
    expect(await run(["faro"], { ask: async () => "no" })).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();

    expect(await run(["faro"], { ask: async () => "si" })).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(await charges()).toHaveLength(3);
    expect(await validationIssues()).toEqual([]);
  });

  it("does not pay again for a file that was left without its entry", async () => {
    const before = await audioPoints();
    await run();
    const generated = await audioPoints();
    synthesize.mockClear();
    await writeJson("content/tours/faro/audio.json", { points: before });
    expect(await run()).toBe(0);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await audioPoints()).toEqual(generated);
  });

  it("stops at a file that was replaced, without paying or overwriting it", async () => {
    await run();
    synthesize.mockClear();
    const { file } = (await audioPoints())["01-faro"];
    await writeFile(at(`public/${file}`), "otro");
    expect(await run()).toBe(1);
    expect(shown()).toContain(file);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await readFile(at(`public/${file}`), "utf8")).toBe("otro");
  });

  it("keeps the files of the previous voice", async () => {
    const old = Object.values(await audioPoints()).map(({ file }) => path.basename(file));
    await run();
    expect(await readdir(at("public/audio/faro"))).toEqual(expect.arrayContaining(old));
  });

  it("writes the entry after its file, and the charge before asking for it", async () => {
    const seen: unknown[] = [];
    synthesize.mockImplementation(async (text, voice) => {
      seen.push([(await charges()).map(({ outcome }) => outcome), (await validationIssues()).length]);
      return createFakeProvider().synthesize(text, voice);
    });
    await run();
    expect(seen).toEqual([
      [["unknown"], 0],
      [["generated", "unknown"], 0],
    ]);
  });
});

/** Otra toma del mismo texto: dura igual y suena distinto. */
const take = (mark: number) => async (text: string, voice: VoiceConfig) => {
  const mp3 = await createFakeProvider().synthesize(text, voice);
  mp3[mp3.length - 1] = mark;
  return mp3;
};

describe("an MP3 without an entry or a charge", () => {
  const AUDIO = "content/tours/faro/audio.json";
  const SPEND = "content/voice-spend.json";

  /** Lo que queda si se generó, no se commiteó y se restauró `content/`. */
  const generateAndRestore = async () => {
    const before = [await readFile(at(AUDIO)), await readFile(at(SPEND))];
    synthesize.mockImplementation(take(1));
    await run();
    const generated = await audioPoints();
    const paid = [await readFile(at(AUDIO)), await readFile(at(SPEND))];
    await writeFile(at(AUDIO), before[0]);
    await writeFile(at(SPEND), before[1]);
    synthesize.mockClear();
    output = [];
    return { generated, paid };
  };

  it.each([[["faro"]], [["faro", "--dry-run"]]])("stops and names it, with %j", async (args) => {
    const { generated } = await generateAndRestore();
    expect(await run(args, { ask: async () => "si" })).toBe(1);
    for (const { file } of Object.values(generated)) expect(shown()).toContain(`public/${file}`);
    expect(shown()).toMatch(/[Rr]estaurá.*audio\.json.*voice-spend\.json.*borrá/);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await charges()).toEqual([]);
  });

  it("stops also when it is from another voice", async () => {
    await generateAndRestore();
    await setConfig({ voice: "otra-voz" });
    expect(await run()).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();
  });

  it("goes on after restoring both files, without paying", async () => {
    const { generated, paid } = await generateAndRestore();
    await writeFile(at(AUDIO), paid[0]);
    await writeFile(at(SPEND), paid[1]);
    expect(await run()).toBe(0);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await audioPoints()).toEqual(generated);
  });

  it("goes on after deleting it, and pays", async () => {
    const { generated } = await generateAndRestore();
    for (const { file } of Object.values(generated)) await rm(at(`public/${file}`));
    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(2);
  });

  it("does not stop at audio of another point whose id starts the same", async () => {
    await writeFile(at("public/audio/faro/01-faro-viejo.0123abcd.mp3"), "otro");
    expect(await run()).toBe(0);
  });

  it("does not stop at an older voice that has its charge", async () => {
    await removeFixtureAudio();
    await run();
    await setConfig({ voice: "otra-voz" });
    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(4);
  });

  it("goes from fake to real audio, even with fake files that nobody names", async () => {
    await removeFixtureAudio();
    await run(["faro", "--fake"]);
    const fakes = await readdir(at("public/audio/faro"));
    await rm(at(AUDIO));
    synthesize.mockImplementation(take(1));
    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(await readdir(at("public/audio/faro"))).toEqual(expect.arrayContaining(fakes));
  });

  it("does not take a paid one for a fake one", async () => {
    const { generated } = await generateAndRestore();
    await rm(at(AUDIO));
    expect(await run(["faro", "--fake"])).toBe(0);
    expect(await run()).toBe(1);
    expect(shown()).toContain(`public/${generated["01-faro"].file}`);

    // Tampoco si una entrada dice que es de prueba.
    const fakes = await audioPoints();
    const { file, fileHash: contentHash } = generated["01-faro"];
    fakes["01-faro"] = { ...fakes["01-faro"], file, fileHash: contentHash };
    await writeJson(AUDIO, { points: fakes });
    output = [];
    expect(await run()).toBe(1);
    expect(shown()).toContain(`public/${file}`);
    expect(synthesize).not.toHaveBeenCalled();
  });
});

describe("the same script paid twice", () => {
  const publicFiles = () => readdir(at("public/audio/faro"));
  const entryOf = async (id: string) => (await audioPoints())[id];
  const confirmed = { ask: async () => "si" };

  let first: AudioEntry;

  beforeEach(async () => {
    await removeFixtureAudio();
    synthesize.mockImplementation(take(1));
    await run();
    first = await entryOf("01-faro");
    synthesize.mockClear();
    synthesize.mockImplementation(take(2));
    output = [];
  });

  it("asks before paying, and the new audio has another path", async () => {
    await rm(at(`public/${first.file}`));
    expect(await run()).toBe(1);
    expect(shown()).toContain("terminal interactiva");
    expect(synthesize).not.toHaveBeenCalled();

    expect(await run(["faro"], confirmed)).toBe(0);
    const second = await entryOf("01-faro");
    expect(second.hash).toBe(first.hash);
    expect(second.fileHash).not.toBe(first.fileHash);
    expect(second.file).toBe(`audio/faro/01-faro.${second.fileHash.slice(0, 8)}.mp3`);
    expect(second.file).not.toBe(first.file);
    expect(await validationIssues()).toEqual([]);

    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it("finds each paid audio by its charge when the entries are gone", async () => {
    const before = await audioPoints();
    await rm(at("content/tours/faro/audio.json"));
    expect(await run()).toBe(0);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await audioPoints()).toEqual(before);
  });

  it("uses the last one paid when both are there without an entry", async () => {
    const old = await readFile(at(`public/${first.file}`));
    await rm(at(`public/${first.file}`));
    await run(["faro"], confirmed);
    const second = await entryOf("01-faro");
    await writeFile(at(`public/${first.file}`), old);
    await rm(at("content/tours/faro/audio.json"));
    expect(await run()).toBe(0);
    expect(await entryOf("01-faro")).toEqual(second);
    expect(await publicFiles()).toContain(path.basename(first.file));
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["between the charge and the MP3", true],
    ["between the MP3 and its entry", false],
  ])("does not pay a third time after a cut %s", async (_name, isMp3Missing) => {
    await rm(at(`public/${first.file}`));
    const cutEntries = await readFile(at("content/tours/faro/audio.json"));
    await run(["faro"], confirmed);
    const second = await entryOf("01-faro");
    const [kept] = (await charges()).filter(({ fileHash }) => fileHash === second.fileHash);
    expect(kept.outcome).toBe("generated");

    // Lo que hay en el disco en ese momento: los bytes aparte y la entrada anterior.
    const mp3 = await readFile(at(`public/${second.file}`));
    await writeFile(at(`.voice-recovery/faro.01-faro.${second.hash}.mp3`), mp3);
    await writeFile(at("content/tours/faro/audio.json"), cutEntries);
    if (isMp3Missing) await rm(at(`public/${second.file}`));

    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(await entryOf("01-faro")).toEqual(second);
    expect(await charges()).toHaveLength(3);
    expect(await readdir(at(".voice-recovery"))).toEqual([]);
    expect(await validationIssues()).toEqual([]);
  });

  it("stops at an MP3 changed by hand, with or without its entry", async () => {
    await writeFile(at(`public/${first.file}`), "otro");
    expect(await run(["faro"], confirmed)).toBe(1);
    await rm(at("content/tours/faro/audio.json"));
    expect(await run(["faro"], confirmed)).toBe(1);
    expect(shown().match(/no es el archivo que se generó/g)).toHaveLength(2);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await readFile(at(`public/${first.file}`), "utf8")).toBe("otro");
  });

  it("stops at a paid MP3 changed by hand even if the entry is from the fake provider", async () => {
    await writeFile(at(`public/${first.file}`), "otro");
    const entry = { ...first, hash: "0".repeat(64), voice: "fake", model: "none", settings: {} };
    await writeJson("content/tours/faro/audio.json", { points: { "01-faro": entry } });
    expect(await run(["faro"], confirmed)).toBe(1);
    expect(shown()).toContain("no es el archivo que se generó");
    expect(synthesize).not.toHaveBeenCalled();
  });

  it("does not delete another paid take that is still kept apart", async () => {
    const { voice, model, settings } = CONFIG;
    const { script } = (await loadTour("faro", at("content/tours"))).tour!.points[0];
    const other = await take(2)(script, { voice, model, settings });
    const kept = `.voice-recovery/faro.01-faro.${first.hash}.mp3`;
    await writeFile(at(kept), other);
    await rm(at("content/tours/faro/audio.json"));
    expect(await run()).toBe(0);
    expect(await entryOf("01-faro")).toEqual(first);
    expect(new Uint8Array(await readFile(at(kept)))).toEqual(other);
  });

  it("does not write over another file that has the name of the new audio", async () => {
    await rm(at(`public/${first.file}`));
    let taken = "";
    synthesize.mockImplementation(async (text, voice) => {
      const mp3 = await take(2)(text, voice);
      taken = `public/audio/faro/01-faro.${fileHash(mp3).slice(0, 8)}.mp3`;
      await writeFile(at(taken), "otro");
      return mp3;
    });
    expect(await run(["faro"], confirmed)).toBe(1);
    expect(shown()).toContain(taken);
    expect(await readFile(at(taken), "utf8")).toBe("otro");

    output = [];
    expect(await run(["faro"], confirmed)).toBe(1);
    expect(shown()).toContain(taken);
    expect(shown()).toContain("sin pagar de nuevo");
    expect(shown()).not.toContain("para pagarlo");

    await rm(at(taken));
    expect(await run()).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(await validationIssues()).toEqual([]);
  });
});

describe("refusing", () => {
  const expectRefusal = async (message: string | RegExp, args?: string[], env?: Record<string, string>) => {
    const before = await audioPoints();
    expect(await run(args, env && { env })).toBe(1);
    expect(shown()).toMatch(message);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await audioPoints()).toEqual(before);
    expect(await charges()).toEqual([]);
  };

  it.each([[["faro"]], [["faro", "--dry-run"]], [["faro", "--fake"]]])(
    "refuses a script without approval, with %j",
    async (args) => {
      await writeJson("content/tours/faro/approvals.json", {});
      await expectRefusal(/01-faro: is not approved/, args);
    },
  );

  it("refuses a script that changed after its approval, even if it was verified again", async () => {
    await editPoint("01-faro", "en 1920", "en 1921");
    const { tour } = await loadTour("faro", at("content/tours"));
    const claims = await readJson("content/tours/faro/claims.json");
    claims.reviews["01-faro"].hash = reviewHash(tour!, "01-faro");
    await writeJson("content/tours/faro/claims.json", claims);
    await expectRefusal(/01-faro: the approval expired/);
  });

  it("refuses an approved script whose verification expired", async () => {
    await editPoint("01-faro", "en 1920", "en 1921");
    const { tour } = await loadTour("faro", at("content/tours"));
    const approvals = await readJson("content/tours/faro/approvals.json");
    approvals.points["01-faro"].hash = approvalHash(tour!.points[0], tour!.claims);
    await writeJson("content/tours/faro/approvals.json", approvals);
    await expectRefusal(/01-faro: changed after it was verified/);
  });

  it("refuses invalid content", async () => {
    await writeFile(at("content/tours/faro/claims.json"), "{ roto");
    await expectRefusal(/claims\.json: invalid JSON/);
  });

  it.each([[[]], [["no-existe"]], [["../faro"]], [["faro", "--dryrun"]], [["faro", "faro"]]])(
    "shows how to use it with %j",
    (args) => expectRefusal(/Uso: pnpm content:audio/, args),
  );

  it.each(["true", "1"])("refuses the real provider with CI=%s", (CI) =>
    expectRefusal(/CI/, ["faro"], { CI, ELEVENLABS_API_KEY: KEY }));

  it("names the missing key and nothing else", async () => {
    await expectRefusal(/^Falta la variable de entorno ELEVENLABS_API_KEY\.$/m, ["faro"], {});
    expect(output.at(-1)).toBe("Falta la variable de entorno ELEVENLABS_API_KEY.");
  });

  it.each([
    ["without a voice", { voice: null }, /voice/],
    ["without a model", { model: null }, /model/],
    ["without what the subscription cost", { subscriptionPaidUsd: null }, /subscriptionPaidUsd/],
    ["without a price for the model", { model: "otro" }, /precio.*otro/],
    ["with the voice of the fake provider", { voice: "fake" }, /voice/],
    ["with a misspelled setting", { settings: { stabilty: 1 } }, /stabilty/],
  ])("refuses a configuration %s", async (_name, changes, message) => {
    await setConfig(changes);
    await expectRefusal(message);
  });

  it("refuses when the spending record is missing, instead of starting from zero", async () => {
    await rm(at("content/voice-spend.json"));
    expect(await run()).toBe(1);
    expect(shown()).toContain("voice-spend.json");
    expect(synthesize).not.toHaveBeenCalled();
  });
});

describe("--dry-run", () => {
  it("shows characters, cost and what was spent, and calls nobody", async () => {
    await spend(1);
    const before = [await audioPoints(), await charges(), await readdir(at("public/audio/faro"))];
    const { tour } = await loadTour("faro", at("content/tours"));
    const characters = tour!.points.reduce((total, { script }) => total + script.length, 0);

    expect(await run(["faro", "--dry-run"], { env: {} })).toBe(0);
    expect(shown()).toContain(`Caracteres: ${characters}`);
    expect(shown()).toContain(`Costo estimado: US$${(characters / 10_000).toFixed(4)}`);
    expect(shown()).toContain("https://example.com/precios, 2026-12-26");
    expect(shown()).toContain("Gastado hasta ahora: US$7.0000");
    expect(synthesize).not.toHaveBeenCalled();
    expect([await audioPoints(), await charges(), await readdir(at("public/audio/faro"))]).toEqual(before);
  });

  it("says when the budget would be exceeded", async () => {
    await spend(9);
    expect(await run(["faro", "--dry-run"])).toBe(0);
    expect(shown()).toMatch(/supera el tope/i);
  });
});

describe("budget", () => {
  it("refuses to exceed it without a terminal", async () => {
    await spend(8.95);
    expect(await run()).toBe(1);
    expect(shown()).toContain("terminal interactiva");
    expect(synthesize).not.toHaveBeenCalled();
  });

  it.each(["no", "", "s", null])("does not spend when the answer is %j", async (answer) => {
    await spend(8.95);
    expect(await run(["faro"], { ask: async () => answer })).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await charges()).toHaveLength(1);
  });

  it("goes on when a person confirms", async () => {
    await spend(8.95);
    expect(await run(["faro"], { ask: async () => "si" })).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(2);
  });

  it("does not ask when the total is exactly the budget", async () => {
    const { tour } = await loadTour("faro", at("content/tours"));
    const characters = tour!.points.reduce((total, { script }) => total + script.length, 0);
    const exact = Number((9 - characters / 10_000).toFixed(6));
    const ask = vi.fn(async () => "no");
    await spend(exact);
    expect(await run(["faro"], { ask })).toBe(0);
    expect(ask).not.toHaveBeenCalled();
  });

  it("counts the subscription", async () => {
    await setConfig({ subscriptionPaidUsd: 15 });
    expect(await run()).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();
  });
});

describe("failures", () => {
  const failSecond = (error: Error) =>
    synthesize.mockImplementation(async (text, voice) => {
      if (synthesize.mock.calls.length === 2) throw error;
      return createFakeProvider().synthesize(text, voice);
    });

  it("keeps what was paid and counts the attempt that may have been charged", async () => {
    const old = await audioPoints();
    failSecond(new ProviderError("ElevenLabs respondió 500", true));
    expect(await run()).toBe(1);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(shown()).toContain("ElevenLabs respondió 500");
    expect((await charges()).map(({ point, outcome }) => [point, outcome])).toEqual([
      ["01-faro", "generated"],
      ["02-muelle", "unknown"],
    ]);
    const points = await audioPoints();
    expect(points["01-faro"].voice).toBe("voz-nueva");
    expect(points["02-muelle"]).toEqual(old["02-muelle"]);
    expect(await validationIssues()).toEqual([]);

    synthesize.mockClear();
    synthesize.mockImplementation(createFakeProvider().synthesize);
    expect(await run()).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await run(["faro"], { ask: async () => "si" })).toBe(0);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(await charges()).toHaveLength(3);
  });

  it("does not count a rejected attempt", async () => {
    failSecond(new ProviderError("ElevenLabs respondió 401", false));
    expect(await run()).toBe(1);
    expect((await charges()).map(({ point }) => point)).toEqual(["01-faro"]);
  });

  it.each<[string, VoiceProvider["synthesize"]]>([
    ["is not audio", async () => new Uint8Array(Buffer.from('{"ok":true}'))],
    [
      "is cut",
      async (text, voice) =>
        (await createFakeProvider().synthesize(text, voice)).slice(0, 417 * 1000),
    ],
  ])("counts a paid answer that %s, and keeps it apart", async (_name, answer) => {
    const before = [await audioPoints(), await readdir(at("public/audio/faro"))];
    synthesize.mockImplementation(answer);
    expect(await run()).toBe(1);
    expect(shown()).toContain("Pudo cobrarse");
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect((await charges()).map(({ outcome }) => outcome)).toEqual(["unknown"]);
    expect([await audioPoints(), await readdir(at("public/audio/faro"))]).toEqual(before);

    const [kept, ...others] = await readdir(at(".voice-recovery"));
    expect(others).toEqual([]);
    expect(shown()).toContain(`.voice-recovery/${kept}`);
    const [{ script }] = (await loadTour("faro", at("content/tours"))).tour!.points;
    const { voice, model, settings } = CONFIG;
    expect(new Uint8Array(await readFile(at(`.voice-recovery/${kept}`)))).toEqual(
      await answer(script, { voice, model, settings }),
    );

    // No se recupera como si sirviera: volver a pedirlo es volver a pagarlo.
    expect(await run()).toBe(1);
    expect(synthesize).toHaveBeenCalledTimes(1);
  });

  it.each(["public/audio/faro", "content/tours/faro/audio.json", "content/voice-spend.json"])(
    "recovers a paid audio without paying again when %s could not be written",
    async (blocked) => {
      const backup = at("backup");
      synthesize.mockImplementationOnce(async (text, voice) => {
        await cp(at(blocked), backup, { recursive: true });
        await rm(at(blocked), { recursive: true });
        // Un archivo donde va la carpeta, o al revés: falla también para root.
        await (path.extname(blocked) === "" ? writeFile(at(blocked), "") : mkdir(at(blocked)));
        return createFakeProvider().synthesize(text, voice);
      });
      expect(await run()).toBe(1);
      expect(shown()).toContain("Pudo cobrarse");
      expect(shown()).toContain("sin pagar de nuevo");
      expect(shown()).not.toContain(root);
      expect(synthesize).toHaveBeenCalledTimes(1);

      await rm(at(blocked), { recursive: true });
      await cp(backup, at(blocked), { recursive: true });
      output = [];
      expect(await run(["faro", "--dry-run"])).toBe(0);
      expect(shown()).toMatch(/01-faro: ya está pago/);
      expect(await run()).toBe(0);
      expect(synthesize).toHaveBeenCalledTimes(2);
      expect((await charges()).map(({ point, outcome }) => [point, outcome])).toEqual([
        ["01-faro", "generated"],
        ["02-muelle", "generated"],
      ]);
      expect(await validationIssues()).toEqual([]);
      expect(await readdir(at(".voice-recovery"))).toEqual([]);
    },
  );

  it("does not use a kept audio that is not the one of its charge", async () => {
    synthesize.mockImplementationOnce(async (text, voice) => {
      await rm(at("public/audio/faro"), { recursive: true });
      await writeFile(at("public/audio/faro"), "");
      return createFakeProvider().synthesize(text, voice);
    });
    await run();
    await rm(at("public/audio/faro"));
    const [kept] = await readdir(at(".voice-recovery"));
    const { voice, model, settings } = CONFIG;
    const other = await createFakeProvider().synthesize("a".repeat(3000), { voice, model, settings });
    await writeFile(at(`.voice-recovery/${kept}`), other);
    const before = [await audioPoints(), await charges()];
    output = [];

    expect(await run()).toBe(1);
    expect(shown()).toContain("no es el que se pagó");
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect([await audioPoints(), await charges()]).toEqual(before);
    const files = await readdir(at(".voice-recovery"));
    expect(files).toEqual([expect.stringMatching(/\.descartado\.mp3$/)]);
    expect(shown()).toContain(files[0]);
    expect(new Uint8Array(await readFile(at(`.voice-recovery/${files[0]}`)))).toEqual(other);
  });

  it("does not ask for audio that it could not keep", async () => {
    await writeFile(at(".voice-recovery"), "");
    expect(await run()).toBe(1);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await charges()).toEqual([]);
    expect(shown()).not.toContain(root);
  });
});

describe("simultaneous runs", () => {
  const LOCK = "content/.voice-spend.lock";

  it.each([0, 30, 130])("pays once when another run starts %i ms later", async (delay) => {
    synthesize.mockImplementation(async (text, voice) => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return createFakeProvider().synthesize(text, voice);
    });
    const second = new Promise((resolve) => setTimeout(resolve, delay)).then(() => run());
    expect((await Promise.all([run(), second])).sort()).toEqual([0, 1]);
    expect(synthesize).toHaveBeenCalledTimes(2);
    expect(await charges()).toHaveLength(2);
    expect(shown()).toContain(LOCK);
    expect(await validationIssues()).toEqual([]);
  });

  it("explains a lock left behind, and does not remove it", async () => {
    await writeFile(at(LOCK), "proceso 123");
    expect(await run()).toBe(1);
    expect(shown()).toMatch(/proceso 123[^]*voice-spend\.json[^]*borr/);
    expect(synthesize).not.toHaveBeenCalled();
    expect(await readFile(at(LOCK), "utf8")).toBe("proceso 123");
    expect(await run(["faro", "--dry-run"])).toBe(0);
  });

  it.each([
    ["finishing", async () => run()],
    ["refusing", async () => run(["faro"], { env: {} })],
    [
      "failing",
      async () => {
        synthesize.mockRejectedValue(new ProviderError("ElevenLabs respondió 500", true));
        return run();
      },
    ],
  ])("releases the lock after %s", async (_name, act) => {
    await act();
    await expect(readFile(at(LOCK))).rejects.toThrow("ENOENT");
  });

  it.each([
    ["the budget", () => setConfig({ budgetUsd: 6.12 })],
    ["the subscription", () => setConfig({ subscriptionPaidUsd: 14.9 })],
  ])("checks %s again before each point", async (_name, change) => {
    synthesize.mockImplementation(async (text, voice) => {
      await change();
      return createFakeProvider().synthesize(text, voice);
    });
    expect(await run()).toBe(1);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(shown()).toContain("tope");
  });
});

describe("--fake", () => {
  it("needs no key, configuration or spending record, also in CI", async () => {
    await rm(at("content/tours/faro/audio.json"));
    await rm(at("content/voice.json"));
    await rm(at("content/voice-spend.json"));
    expect(await run(["faro", "--fake"], { env: { CI: "true" } })).toBe(0);
    expect(Object.values(await audioPoints()).map(({ voice }) => voice)).toEqual(["fake", "fake"]);
    expect(synthesize).not.toHaveBeenCalled();
    expect((await validationIssues()).map(({ message }) => message)).toEqual([
      "01-faro: was made by the fake provider, not a voice",
      "02-muelle: was made by the fake provider, not a voice",
    ]);
  });

  it("does nothing the second time, and makes again a file that was changed", async () => {
    await rm(at("content/tours/faro/audio.json"));
    await run(["faro", "--fake"]);
    const before = await audioPoints();
    const { file, fileHash: made } = before["01-faro"];
    expect(file).toBe(`audio/faro/01-faro.${made.slice(0, 8)}.mp3`);
    output = [];
    await run(["faro", "--fake"]);
    expect(shown()).toContain("01-faro: sin cambios");

    await writeFile(at(`public/${file}`), "otro");
    expect(await run(["faro", "--fake"])).toBe(0);
    expect(await audioPoints()).toEqual(before);
    expect(fileHash(await readFile(at(`public/${file}`)))).toBe(made);
  });

  it("does not replace audio with a real voice", async () => {
    const before = await audioPoints();
    expect(await run(["faro", "--fake"])).toBe(1);
    expect(shown()).toContain("voz real");
    expect(await audioPoints()).toEqual(before);
  });
});
