import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { isYes } from "../content/approval-review";
import { audioHash, audioPath, fileHash } from "../content/hashes";
import { listTourSlugs, loadTour } from "../content/load";
import { pointApprovalIssues } from "../content/publish";
import { type AudioEntry, FAKE_VOICE, isPlaceholderVoice, type Tour } from "../content/schema";
import { formatIssue } from "../content/validate";
import { visible } from "../content/visible";
import { type AudioConfig, CONFIG_FILE, readConfig } from "./config";
import { createFakeProvider, isFakeAudio } from "./fake";
import { writeAtomically, writeJsonFile } from "./json-file";
import { withLock } from "./lock";
import { spokenDurationS } from "./mp3";
import { ProviderError, type VoiceConfig, type VoiceProvider } from "./provider";
import {
  type Charge,
  confirmCharge,
  dropCharge,
  openCharge,
  readCharges,
  SPEND_FILE,
  sumUsd,
} from "./spend";

const KEY_VARIABLE = "ELEVENLABS_API_KEY";
/** Lo que se pagó y todavía no está en su lugar. Fuera de `public/` y de git. */
const RECOVERY_DIR = ".voice-recovery";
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
  /**
   * `keep`: está vigente. `register`: ya se pagó y falta su entrada. `recover`: ya se pagó y no se
   * llegó a guardar.
   */
  action: "keep" | "register" | "recover" | "generate";
  /** El MP3 que ya está en su lugar, relativo a `public/`. Uno nuevo se nombra cuando llega. */
  file: string | null;
  /** Cargos anteriores por este mismo audio: pedirlo otra vez es pagarlo otra vez. */
  paid: Charge[];
}

/** Un problema que se explica con su mensaje. */
class Refusal extends Error {}

const DRY_RUN_NOTICE = "Prueba sin generar: no se llamó al proveedor.";
const DONE_NOTICE = "Todos los audios están al día.";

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

const recoveryFile = (slug: string, { id, hash }: Pick<PlannedAudio, "id" | "hash">) =>
  `${RECOVERY_DIR}/${slug}.${id}.${hash}.mp3`;

async function readHash(file: string): Promise<string | null> {
  try {
    return fileHash(await readFile(file));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

const mp3File = (slug: string, id: string, contentHash: string) =>
  `${audioPath(slug, id, contentHash)}.mp3`;

/**
 * El MP3 de este pedido que ya está en `public/`: el de la entrada o, si no está, el último que se
 * pagó. El nombre depende del contenido: solo la entrada y los cargos dicen cuál buscar.
 */
async function findPlaced(
  { slug, audio }: Tour,
  id: string,
  {
    hash,
    voice,
    paid,
    keptHash,
  }: { hash: string; voice: string; paid: Charge[]; keptHash: string | null },
  publicDir: string,
): Promise<Pick<PlannedAudio, "action" | "file"> | null> {
  const entry = Object.hasOwn(audio, id) ? audio[id] : null;
  const lastPaidHash = paid.at(-1)?.fileHash;
  const willRecover =
    keptHash !== null && (lastPaidHash === undefined || lastPaidHash === keptHash);
  const known = [
    ...(entry?.hash === hash
      ? [{ action: "keep" as const, file: entry.file, contentHash: entry.fileHash }]
      : []),
    ...paid.toReversed().flatMap(({ fileHash: contentHash }) =>
      contentHash === undefined
        ? []
        : [{ action: "register" as const, file: mp3File(slug, id, contentHash), contentHash }],
    ),
  ];
  for (const { action, file, contentHash } of known) {
    const currentHash = await readHash(path.join(publicDir, file));
    if (currentHash === contentHash) return { action, file };
    if (currentHash !== null && voice !== FAKE_VOICE) {
      throw new Refusal(
        willRecover
          ? `public/${file} no es el archivo que se generó. El que se pagó está en ${RECOVERY_DIR}/: borrá o mové el de public/ y la próxima corrida lo pone en su lugar sin pagar de nuevo.`
          : `public/${file} no es el archivo que se generó. Restauralo desde git, o borralo para pagarlo de nuevo.`,
      );
    }
  }
  return null;
}

/**
 * Los MP3 de un punto que pueden estar pagos sin que nada lo diga, por ejemplo si se restauró
 * `content/` después de generarlos.
 */
async function findUnexplained(
  { slug, audio }: Tour,
  id: string,
  charges: Charge[],
  publicDir: string,
): Promise<string[]> {
  const dir = `audio/${slug}`;
  const names = await readdir(path.join(publicDir, dir)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const explained = new Set([
    ...Object.values(audio).flatMap((entry) =>
      isPlaceholderVoice(entry.voice) ? [] : [entry.fileHash],
    ),
    ...charges.map((charge) => charge.fileHash),
  ]);
  const unexplained: string[] = [];
  for (const name of names.sort()) {
    // Con el punto: el id de un punto puede ser el comienzo de otro.
    if (!name.startsWith(`${id}.`) || !name.endsWith(".mp3")) continue;
    const mp3 = await readFile(path.join(publicDir, dir, name));
    if (!explained.has(fileHash(mp3)) && !isFakeAudio(mp3)) {
      unexplained.push(`public/${dir}/${name}`);
    }
  }
  return unexplained;
}

async function planAudio(
  tour: Tour,
  { voice, model, settings }: VoiceConfig,
  charges: Charge[],
  root: string,
): Promise<PlannedAudio[]> {
  const publicDir = path.join(root, "public");
  const plan: PlannedAudio[] = [];
  const unexplained: string[] = [];
  for (const { id, script } of tour.points) {
    const hash = audioHash(script, voice, model, settings);
    const paid = charges.filter((charge) => charge.hash === hash);
    const keptHash =
      voice === FAKE_VOICE
        ? null
        : await readHash(path.join(root, recoveryFile(tour.slug, { id, hash })));
    const placed = await findPlaced(tour, id, { hash, voice, paid, keptHash }, publicDir);
    const pending = { action: keptHash === null ? "generate" : "recover", file: null } as const;
    const item = { id, script, hash, paid, ...(placed ?? pending) };
    plan.push(item);
    if (item.action === "generate" && voice !== FAKE_VOICE) {
      unexplained.push(...(await findUnexplained(tour, id, charges, publicDir)));
    }
  }
  if (unexplained.length > 0) {
    throw new Refusal(
      [
        "Hay MP3 que pueden estar pagos y no figuran en audio.json ni en el registro de gasto:",
        ...unexplained.map((file) => `- ${visible(file)}`),
        `Restaurá content/tours/${tour.slug}/audio.json y ${SPEND_FILE} como quedaron al generarlos, o borrá esos MP3 para pagarlos de nuevo.`,
      ].join("\n"),
    );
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
  recover: "ya está pago, falta guardarlo",
  generate: "a generar",
};

function describePaid(paid: Charge[]): string {
  if (paid.length === 0) return "";
  const total = usd(sumUsd(paid.map(({ costUsd }) => costUsd)));
  const outcomes = [...new Set(paid.map(({ outcome }) => outcome))].join(", ");
  return `. Atención: ya hay ${paid.length} ${paid.length === 1 ? "cargo" : "cargos"} por este mismo audio (${total}, ${outcomes})`;
}

function describePlan(tour: Tour, plan: PlannedAudio[], { voice, model }: VoiceConfig): string {
  const pending = plan.filter(({ action }) => action === "generate");
  const characters = pending.reduce((total, { script }) => total + script.length, 0);
  return [
    `${tour.slug}: voz ${visible(voice)}, modelo ${visible(model)}`,
    ...plan.map(({ id, script, action, paid }) =>
      action === "generate"
        ? `- ${id}: ${PLAN_LABELS[action]}, ${script.length} caracteres${describePaid(paid)}`
        : `- ${id}: ${PLAN_LABELS[action]}`,
    ),
    `Caracteres: ${characters}`,
  ].join("\n");
}

async function saveEntry(
  tour: Tour,
  { id, script, hash }: PlannedAudio,
  voice: VoiceConfig,
  mp3: Uint8Array,
  root: string,
): Promise<string> {
  const contentHash = fileHash(mp3);
  const file = mp3File(tour.slug, id, contentHash);
  const entry: AudioEntry = {
    file,
    hash,
    fileHash: contentHash,
    durationS: Number(spokenDurationS(mp3, script).toFixed(2)),
    ...voice,
  };
  tour.audio[id] = entry;
  const points = Object.fromEntries(
    tour.points.flatMap((point) =>
      Object.hasOwn(tour.audio, point.id) ? [[point.id, tour.audio[point.id]]] : [],
    ),
  );
  await writeJsonFile(path.join(root, "content/tours", tour.slug, "audio.json"), { points });
  return file;
}

/** Un mensaje que se puede mostrar: sin rutas de la máquina ni el error entero. */
function explain(error: unknown, root: string): string {
  if (!(error instanceof Error)) return "falló sin explicar por qué";
  const { code, path: file } = error as NodeJS.ErrnoException;
  if (code === undefined) return error.message;
  const name = file === undefined ? "" : path.relative(root, file);
  return `no se pudo leer o escribir${name && !name.startsWith("..") ? ` ${name}` : ""} (${code})`;
}

const openPointCharge = (
  tour: Tour,
  { id, script, hash }: PlannedAudio,
  { voice, model }: VoiceConfig,
  price: number,
  { root, date }: GenerateContext,
) =>
  openCharge(root, {
    date,
    tour: tour.slug,
    point: id,
    hash,
    voice,
    model,
    characters: script.length,
    costUsd: costOf(script, price),
  });

/** Pide el audio y guarda los bytes como llegan, antes de mirarlos o de anotar nada más. */
async function buyAudio(
  tour: Tour,
  item: PlannedAudio,
  voice: VoiceConfig,
  provider: VoiceProvider,
  price: number,
  context: GenerateContext,
): Promise<void> {
  const { root } = context;
  await mkdir(path.join(root, RECOVERY_DIR), { recursive: true });
  // Si no se va a poder guardar, mejor saberlo antes de pagar.
  const recovery = path.join(root, recoveryFile(tour.slug, item));
  await writeAtomically(`${recovery}.prueba`, "");
  await rm(`${recovery}.prueba`);

  const chargeId = await openPointCharge(tour, item, voice, price, context);
  const counted = `Pudo cobrarse: quedan contados ${usd(costOf(item.script, price))}.`;
  let mp3: Uint8Array;
  try {
    mp3 = await provider.synthesize(item.script, voice);
  } catch (error) {
    const reason = explain(error, root);
    if (error instanceof ProviderError && !error.mayHaveCharged) {
      await dropCharge(root, chargeId);
      throw new Refusal(`${item.id}: ${reason}. No se cobró.`);
    }
    throw new Refusal(`${item.id}: ${reason}. ${counted}`);
  }
  try {
    await writeAtomically(recovery, mp3);
  } catch (error) {
    throw new Refusal(`${item.id}: ${explain(error, root)}. ${counted} El audio se perdió.`);
  }
}

/** Pone en su lugar un audio pago. Lo que no sirve queda aparte, para mirarlo. */
async function storePaidAudio(
  tour: Tour,
  item: PlannedAudio,
  voice: VoiceConfig,
  price: number,
  context: GenerateContext,
): Promise<string> {
  const { root } = context;
  const kept = recoveryFile(tour.slug, item);
  const mp3 = await readFile(path.join(root, kept));
  const setAside = async (reason: string) => {
    const rejected = kept.replace(/\.mp3$/, `.${randomUUID()}.descartado.mp3`);
    await rename(path.join(root, kept), path.join(root, rejected));
    return new Refusal(
      `${item.id}: ${reason}. Pudo cobrarse: queda contado. El archivo está en ${rejected}.`,
    );
  };
  try {
    spokenDurationS(mp3, item.script);
  } catch (error) {
    throw await setAside(explain(error, root));
  }
  try {
    const charge = (await readCharges(root)).findLast(({ hash }) => hash === item.hash);
    if (charge?.fileHash !== undefined && charge.fileHash !== fileHash(mp3)) {
      throw await setAside(`el audio guardado en ${RECOVERY_DIR}/ no es el que se pagó`);
    }
    const chargeId = charge?.id ?? (await openPointCharge(tour, item, voice, price, context));
    await confirmCharge(root, chargeId, fileHash(mp3));
    const file = mp3File(tour.slug, item.id, fileHash(mp3));
    const occupant = await readHash(path.join(root, "public", file));
    if (occupant !== null && occupant !== fileHash(mp3)) {
      throw new Error(`public/${file} ya existe y es otro archivo: movelo o borralo`);
    }
    return await placeAudio(tour, item, voice, mp3, root);
  } catch (error) {
    if (error instanceof Refusal) throw error;
    throw new Refusal(
      `${item.id}: ${explain(error, root)}. Pudo cobrarse: queda contado. El audio está en ${kept}: la próxima corrida lo usa sin pagar de nuevo.`,
    );
  }
}

async function placeAudio(
  tour: Tour,
  item: PlannedAudio,
  voice: VoiceConfig,
  mp3: Uint8Array,
  root: string,
): Promise<string> {
  const file = path.join(root, "public", mp3File(tour.slug, item.id, fileHash(mp3)));
  await mkdir(path.dirname(file), { recursive: true });
  await writeAtomically(file, mp3);
  return saveEntry(tour, item, voice, mp3, root);
}

/** Lo que hay que preguntarle a una persona antes de gastar. */
function spendingDoubts(total: number, budgetUsd: number, pending: PlannedAudio[]): string[] {
  const repeated = pending.filter(({ paid }) => paid.length > 0).map(({ id }) => id);
  return [
    ...(total > budgetUsd ? [`Superás el tope de ${usd(budgetUsd)}.`] : []),
    ...(repeated.length > 0 ? [`Volvés a pagar audios con cargos: ${repeated.join(", ")}.`] : []),
  ];
}

async function confirmSpending(doubts: string[], ask: GenerateContext["ask"]): Promise<void> {
  if (doubts.length === 0) return;
  const reasons = doubts.join(" ");
  if (!ask) {
    throw new Refusal(`${reasons} Seguir necesita una terminal interactiva: lo confirma una persona.`);
  }
  const answer = await ask(`${reasons} Escribí "si" para seguir: `);
  if (answer === null || !isYes(answer)) throw new Refusal("No se generó nada.");
}

const spentSoFar = ({ subscriptionPaidUsd }: AudioConfig, charges: Charge[]) =>
  sumUsd([subscriptionPaidUsd, ...charges.map(({ costUsd }) => costUsd)]);

/** El registro o el tope pueden haber cambiado desde que se calculó el plan. */
async function checkBudgetAgain(root: string, cost: number, confirmedUsd: number): Promise<void> {
  const config = await readConfig(root);
  const total = sumUsd([spentSoFar(config, await readCharges(root)), cost]);
  if (total > Math.max(config.budgetUsd, confirmedUsd)) {
    throw new Refusal(`El gasto o el tope cambiaron: ${usd(total)} supera el tope. Empezá de nuevo.`);
  }
}

async function generate(
  { slug, isDryRun, isFake }: ReturnType<typeof parseArgs>,
  context: GenerateContext,
): Promise<void> {
  const { root, env, print } = context;
  const tour = await loadApprovedTour(slug, path.join(root, "content/tours"));
  if (isFake && Object.values(tour.audio).some(({ voice }) => !isPlaceholderVoice(voice))) {
    throw new Refusal("El recorrido ya tiene audios con voz real: --fake no los reemplaza.");
  }

  if (isFake) {
    const plan = await planAudio(tour, FAKE_CONFIG, [], root);
    print(describePlan(tour, plan, FAKE_CONFIG));
    if (isDryRun) return print(DRY_RUN_NOTICE);
    const provider = createFakeProvider();
    for (const item of plan.filter(({ action }) => action !== "keep")) {
      const mp3 = await provider.synthesize(item.script, FAKE_CONFIG);
      const file = await placeAudio(tour, item, FAKE_CONFIG, mp3, root);
      print(`${item.id}: listo, public/${file}`);
    }
    return print(DONE_NOTICE);
  }

  const config = await readConfig(root);
  const price = pricePer1000(config);
  const voice: VoiceConfig = {
    voice: config.voice,
    model: config.model,
    settings: config.settings,
  };
  const charges = await readCharges(root);
  const plan = await planAudio(tour, voice, charges, root);
  const pending = plan.filter(({ action }) => action === "generate");

  const { budgetUsd, subscriptionPaidUsd, pricing } = config;
  const cost = sumUsd(pending.map(({ script }) => costOf(script, price)));
  const spent = spentSoFar(config, charges);
  const total = sumUsd([spent, cost]);
  const doubts = pending.length > 0 ? spendingDoubts(total, budgetUsd, pending) : [];
  print(
    [
      describePlan(tour, plan, voice),
      `Costo estimado: ${usd(cost)} (US$${price} cada 1000 caracteres, según ${visible(pricing.source)}, ${pricing.checkedOn})`,
      `Gastado hasta ahora: ${usd(spent)} (suscripción ${usd(subscriptionPaidUsd)}, audios ${usd(sumUsd([spent, -subscriptionPaidUsd]))})`,
      `Total después de generar: ${usd(total)} de ${usd(budgetUsd)}`,
      ...(total > budgetUsd ? ["Supera el tope."] : []),
      ...(doubts.length > 0 ? ["Va a pedir confirmación en una terminal."] : []),
    ].join("\n"),
  );
  if (isDryRun) return print(DRY_RUN_NOTICE);

  let provider: VoiceProvider | null = null;
  if (pending.length > 0) {
    const apiKey = env[KEY_VARIABLE];
    if (!apiKey) throw new Refusal(`Falta la variable de entorno ${KEY_VARIABLE}.`);
    provider = context.createProvider(apiKey);
    await confirmSpending(doubts, context.ask);
  }

  const confirmedUsd = total > budgetUsd ? total : 0;
  for (const item of plan) {
    if (item.action === "keep") continue;
    let file = item.file;
    if (file !== null) {
      const mp3 = await readFile(path.join(root, "public", file));
      await saveEntry(tour, item, voice, mp3, root);
    } else {
      if (item.action === "generate" && provider) {
        await checkBudgetAgain(root, costOf(item.script, price), confirmedUsd);
        await buyAudio(tour, item, voice, provider, price, context);
      }
      file = await storePaidAudio(tour, item, voice, price, context);
    }
    // Si lo que quedó aparte es otra toma, también está paga: no se borra.
    const recovery = path.join(root, recoveryFile(slug, item));
    if ((await readHash(recovery)) === tour.audio[item.id].fileHash) await rm(recovery);
    print(`${item.id}: listo, public/${file}`);
  }
  print(DONE_NOTICE);
}

/** Devuelve el código de salida. */
export async function runGenerateAudio(args: string[], context: GenerateContext): Promise<number> {
  const { root, env, printError } = context;
  try {
    const options = parseArgs(args, await listTourSlugs(path.join(root, "content/tours")));
    if (!options.isFake && isCi(env)) {
      throw new Refusal("En CI no se usa el proveedor real, que cobra.");
    }
    const run = () => generate(options, context);
    await (options.isDryRun ? run() : withLock(root, run));
    return 0;
  } catch (error) {
    // Solo el mensaje: un error entero puede arrastrar encabezados o la clave.
    printError(explain(error, root));
    return 1;
  }
}
