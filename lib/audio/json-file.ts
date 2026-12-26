import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";

/** Un corte deja el archivo anterior entero, nunca uno a medias. */
export async function writeAtomically(file: string, content: string | Uint8Array): Promise<void> {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, content);
    await rename(temporary, file);
  } finally {
    await rm(temporary, { force: true });
  }
}

export const writeJsonFile = (file: string, data: unknown) =>
  writeAtomically(file, `${JSON.stringify(data, null, 2)}\n`);

export async function readJsonFile<S extends z.ZodType>(
  schema: S,
  root: string,
  name: string,
): Promise<z.output<S>> {
  let data: unknown;
  try {
    data = JSON.parse(await readFile(path.join(root, name), "utf8"));
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    throw new Error(`${name}: ${code === "ENOENT" ? "no existe" : "no se puede leer"}`);
  }
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const problems = result.error.issues.map(({ path: field, message }) =>
    [name, field.map(String).join("."), message].filter((part) => part !== "").join(": "),
  );
  throw new Error(problems.join("\n"));
}
