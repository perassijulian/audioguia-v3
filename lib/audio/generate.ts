import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { isYes } from "../content/approval-review";
import { audioHash, fileHash, shortHash } from "../content/hashes";
import { listTourSlugs, loadTour } from "../content/load";
import { pointApprovalIssues } from "../content/publish";
import { type AudioEntry, FAKE_VOICE, isPlaceholderVoice, type Tour } from "../content/schema";
import { formatIssue } from "../content/validate";
import { visible } from "../content/visible";
import { type AudioConfig, CONFIG_FILE, readConfig } from "./config";
import { createFakeProvider } from "./fake";
import { writeAtomically, writeJsonFile } from "./json-file";
import { mp3DurationS } from "./mp3";
import { ProviderError, type VoiceConfig, type VoiceProvider } from "./provider";
import { type Charge, confirmCharge, dropCharge, openCharge, readCharges, sumUsd } from "./spend";

const KEY_VARIABLE = "ELEVENLABS_API_KEY";
const FAKE_CONFIG: VoiceConfig = { voice: FAKE_VOICE, model: "none", settings: {} };

export interface GenerateContext {
  root: string;
  env: Record<string, string | undefined>;
  date: string;
  print: (text: string) => void;
  printError: (text: string) => void;
  /** `null` si no hay una terminal interactiva. La respuesta es `null` si se cerró. */
  ask: ((question: string) => Promise<string | null>) | null;
  /** El proveedor que cobra. */
  createProvider: (apiKey: string) => VoiceProvider;
}

interface PlannedAudio {
  id: string;
  script: string;
  hash: string;
  /** Relativo a `public/`. */
  file: string;
  /** `keep`: está vigente. `register`: ya se pagó y falta su entrada. */
  action: "keep" | "register" | "generate";
}

/** Un problema que se explica con su mensaje. */
class Refusal extends Error {}

const usd = (amount: number) => `US$${amount.toFixed(4)}`;

function parseArgs(args: string[], slugs: string[]) {
  const [slug, ...flags] = args;
  const isValid =
    slugs.includes(slug) &&
    new Set(flags).size === flags.length &&
    flags.every((flag) => flag === "--dry-run" || flag === "--fake");
  if (!isValid) {
    throw new Refusal(
      `Uso: pnpm content:audio <slug> [--dry-run] [--fake]\nRecorridos: ${slugs.map(visible).join(", ")}`,
    );
  }
  return { slug, isDryRun: flags.includes("--dry-run"), isFake: flags.includes("--fake") };
}

const isCi = ({ CI }: GenerateContext["env"]) => CI !== undefined && !["", "0", "false"].includes(CI);

async function loadApprovedTour(slug: string, contentDir: string): Promise<Tour> {
  const { tour, issues } = await loadTour(slug, contentDir);
  if (!tour || issues.length > 0) {
    throw new Refusal(["Primero corregí el contenido:", ...issues.map(formatIssue)].join("\n"));
  }
  if (tour.points.length === 0) throw new Refusal("El recorrido no tiene puntos.");
  const pending = tour.points.flatMap((point) => pointApprovalIssues(tour, point));
  if (pending.length > 0) {
    throw new Refusal(
      ["Solo se genera el audio de guiones aprobados:", ...pending.map(formatIssue)].join("\n"),
    );
  }
  return tour;
}

async function readHash(file: string): Promise<string | null> {
  try {
    return fileHash(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function planAudio(
  tour: Tour,
  { voice, model, settings }: VoiceConfig,
  charges: Charge[],
  publicDir: string,
): Promise<PlannedAudio[]> {
  const plan: PlannedAudio[] = [];
  for (const { id, script } of tour.points) {
    const hash = audioHash(script, voice, model, settings);
    const file = `audio/${tour.slug}/${id}.${shortHash(hash)}.mp3`;
    const entry = Object.hasOwn(tour.audio, id) ? tour.audio[id] : null;
    const currentHash = await readHash(path.join(publicDir, file));

    let action: PlannedAudio["action"] = "generate";
    if (currentHash !== null) {
      if (entry?.hash === hash && entry.fileHash === currentHash) {
        action = "keep";
      } else if (charges.some((paid) => paid.hash === hash && paid.fileHash === currentHash)) {
        action = "register";
      } else if (voice !== FAKE_VOICE) {
        throw new Refusal(
          `public/${file} no es el archivo que se generó. Restauralo desde git, o borralo para pagarlo de nuevo.`,
        );
      }
    }
    plan.push({ id, script, hash, file, action });
  }
  return plan;
}

function pricePer1000({ model, pricing }: AudioConfig): number {
  if (!Object.hasOwn(pricing.usdPer1000Characters, model)) {
    throw new Refusal(`${CONFIG_FILE}: falta el precio del modelo "${visible(model)}"`);
  }
  return pricing.usdPer1000Characters[model];
}

const costOf = (script: string, price: number) => sumUsd([(script.length * price) / 1000]);

const PLAN_LABELS: Record<PlannedAudio["action"], string> = {
  keep: "sin cambios",
  register: "ya está pago, falta anotarlo en audio.json",
  generate: "a generar",
};

function describePlan(tour: Tour, plan: PlannedAudio[], { voice, model }: VoiceConfig): string {
  const pending = plan.filter(({ action }) => action === "generate");
  const characters = pending.reduce((total, { script }) => total + script.length, 0);
  return [
    `${tour.slug}: voz ${visible(voice)}, modelo ${visible(model)}`,
    ...plan.map(({ id, script, action }) =>
      action === "generate"
        ? `- ${id}: ${PLAN_LABELS[action]}, ${script.length} caracteres`
        : `- ${id}: ${PLAN_LABELS[action]}`,
    ),
    `Caracteres: ${characters}`,
  ].join("\n");
}

async function saveEntry(
  tour: Tour,
  { id, hash, file }: PlannedAudio,
  voice: VoiceConfig,
  mp3: Uint8Array,
  root: string,
) {
  const entry: AudioEntry = {
    file,
    hash,
    fileHash: fileHash(mp3),
    durationS: Number(mp3DurationS(mp3).toFixed(2)),
    ...voice,
  };
  tour.audio[id] = entry;
  const points = Object.fromEntries(
    tour.points.flatMap((point) =>
      Object.hasOwn(tour.audio, point.id) ? [[point.id, tour.audio[point.id]]] : [],
    ),
  );
  await writeJsonFile(path.join(root, "content/tours", tour.slug, "audio.json"), { points });
}

/** Pide el audio y lo anota como gasto. `price` es `null` si el proveedor no cobra. */
async function buyAudio(
  tour: Tour,
  { id, script, hash }: PlannedAudio,
  voice: VoiceConfig,
  provider: VoiceProvider,
  price: number | null,
  { root, date }: GenerateContext,
): Promise<Uint8Array> {
  if (price === null) return provider.synthesize(script, voice);

  const costUsd = costOf(script, price);
  const chargeId = await openCharge(root, {
    date,
    tour: tour.slug,
    point: id,
    hash,
    voice: voice.voice,
    model: voice.model,
    characters: script.length,
    costUsd,
  });
  try {
    const mp3 = await provider.synthesize(script, voice);
    mp3DurationS(mp3);
    await confirmCharge(root, chargeId, fileHash(mp3));
    return mp3;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "falló sin explicar por qué";
    if (error instanceof ProviderError && !error.mayHaveCharged) {
      await dropCharge(root, chargeId);
      throw new Refusal(`${id}: ${reason}. No se cobró.`);
    }
    throw new Refusal(`${id}: ${reason}. Pudo cobrarse: quedan contados ${usd(costUsd)}.`);
  }
}

async function confirmBudget(
  total: number,
  budgetUsd: number,
  ask: GenerateContext["ask"],
): Promise<void> {
  if (total <= budgetUsd) return;
  if (!ask) {
    throw new Refusal("Superar el tope necesita una terminal interactiva: lo confirma una persona.");
  }
  const answer = await ask(`Superás el tope de ${usd(budgetUsd)}. Escribí "si" para seguir: `);
  if (answer === null || !isYes(answer)) throw new Refusal("No se generó nada.");
}

async function generate(args: string[], context: GenerateContext): Promise<void> {
  const { root, env, print } = context;
  const contentDir = path.join(root, "content/tours");
  const publicDir = path.join(root, "public");
  const { slug, isDryRun, isFake } = parseArgs(args, await listTourSlugs(contentDir));
  if (!isFake && isCi(env)) throw new Refusal("En CI no se usa el proveedor real, que cobra.");

  const tour = await loadApprovedTour(slug, contentDir);
  if (isFake && Object.values(tour.audio).some(({ voice }) => !isPlaceholderVoice(voice))) {
    throw new Refusal("El recorrido ya tiene audios con voz real: --fake no los reemplaza.");
  }

  const config = isFake ? null : await readConfig(root);
  const price = config && pricePer1000(config);
  const voice: VoiceConfig = config
    ? { voice: config.voice, model: config.model, settings: config.settings }
    : FAKE_CONFIG;
  const charges = config ? await readCharges(root) : [];
  const plan = await planAudio(tour, voice, charges, publicDir);
  const pending = plan.filter(({ action }) => action === "generate");
  print(describePlan(tour, plan, voice));

  let total = 0;
  if (config && price !== null) {
    const { budgetUsd, subscriptionPaidUsd, pricing } = config;
    const cost = sumUsd(pending.map(({ script }) => costOf(script, price)));
    const generated = sumUsd(charges.map(({ costUsd }) => costUsd));
    const spent = sumUsd([subscriptionPaidUsd, generated]);
    total = sumUsd([spent, cost]);
    print(
      [
        `Costo estimado: ${usd(cost)} (US$${price} cada 1000 caracteres, según ${visible(pricing.source)}, ${pricing.checkedOn})`,
        `Gastado hasta ahora: ${usd(spent)} (suscripción ${usd(subscriptionPaidUsd)}, audios ${usd(generated)})`,
        `Total después de generar: ${usd(total)} de ${usd(budgetUsd)}`,
        ...(total > budgetUsd ? ["Supera el tope: va a pedir confirmación."] : []),
      ].join("\n"),
    );
  }
  if (isDryRun) return print("Prueba sin generar: no se llamó al proveedor.");

  let provider = createFakeProvider();
  if (config && pending.length > 0) {
    const apiKey = env[KEY_VARIABLE];
    if (!apiKey) throw new Refusal(`Falta la variable de entorno ${KEY_VARIABLE}.`);
    provider = context.createProvider(apiKey);
    await confirmBudget(total, config.budgetUsd, context.ask);
  }

  await mkdir(path.join(publicDir, "audio", slug), { recursive: true });
  for (const item of plan) {
    if (item.action === "keep") continue;
    const file = path.join(publicDir, item.file);
    if (item.action === "generate") {
      await writeAtomically(file, await buyAudio(tour, item, voice, provider, price, context));
    }
    await saveEntry(tour, item, voice, await readFile(file), root);
    print(`${item.id}: listo, public/${item.file}`);
  }
  print("Todos los audios están al día.");
}

/** Devuelve el código de salida. */
export async function runGenerateAudio(args: string[], context: GenerateContext): Promise<number> {
  try {
    await generate(args, context);
    return 0;
  } catch (error) {
    // Solo el mensaje: un error entero puede arrastrar encabezados o la clave.
    context.printError(error instanceof Error ? error.message : "Falló sin explicar por qué.");
    return 1;
  }
}
