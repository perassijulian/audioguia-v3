import { randomUUID } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import { sha256, text } from "../content/fields";
import { readJsonFile, writeJsonFile } from "./json-file";

export const SPEND_FILE = "content/voice-spend.json";

const chargeSchema = z.strictObject({
  id: z.uuid(),
  date: z.iso.date(),
  tour: text,
  point: text,
  /** El `hash` de `audio.json`: qué se pidió. */
  hash: sha256,
  voice: text,
  model: text,
  characters: z.number().int().positive(),
  costUsd: z.number().nonnegative(),
  /** `unknown`: se pidió y no se sabe si se cobró. Se cuenta igual. */
  outcome: z.enum(["unknown", "generated"]),
  /** El `fileHash` de lo que devolvió el proveedor, si llegó. */
  fileHash: sha256.optional(),
});
const spendSchema = z.strictObject({ charges: z.array(chargeSchema) });

export type Charge = z.output<typeof chargeSchema>;

const MICROS = 1_000_000;

/** Suma en millonésimas, para que el tope no dependa del redondeo binario. */
export const sumUsd = (amounts: number[]) =>
  amounts.reduce((total, amount) => total + Math.round(amount * MICROS), 0) / MICROS;

export const readCharges = async (root: string): Promise<Charge[]> =>
  (await readJsonFile(spendSchema, root, SPEND_FILE)).charges;

const saveCharges = (root: string, charges: Charge[]) =>
  writeJsonFile(path.join(root, SPEND_FILE), { charges });

/** Anota el gasto antes de pedirlo: si el proceso se corta, queda contado. */
export async function openCharge(
  root: string,
  details: Omit<Charge, "id" | "outcome" | "fileHash">,
): Promise<string> {
  const id = randomUUID();
  await saveCharges(root, [...(await readCharges(root)), { id, ...details, outcome: "unknown" }]);
  return id;
}

export async function confirmCharge(root: string, id: string, fileHash: string): Promise<void> {
  const charges = await readCharges(root);
  await saveCharges(
    root,
    charges.map((charge) =>
      charge.id === id ? { ...charge, outcome: "generated", fileHash } : charge,
    ),
  );
}

export async function dropCharge(root: string, id: string): Promise<void> {
  const charges = await readCharges(root);
  await saveCharges(
    root,
    charges.filter((charge) => charge.id !== id),
  );
}
