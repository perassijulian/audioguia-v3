import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { visible } from "../content/visible";
import { SPEND_FILE } from "./spend";

const LOCK_FILE = "content/.voice-spend.lock";

/** Una sola corrida a la vez: dos juntas pagarían lo mismo dos veces. */
export async function withLock<T>(root: string, run: () => Promise<T>): Promise<T> {
  const file = path.join(root, LOCK_FILE);
  try {
    await writeFile(file, `proceso ${process.pid}, desde ${new Date().toISOString()}`, {
      flag: "wx",
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const owner = visible(await readFile(file, "utf8").catch(() => ""));
    throw new Error(
      [
        `Hay otra corrida en curso, o una que se cortó: existe ${LOCK_FILE} (${owner || "sin datos"}).`,
        `Si ese proceso ya no existe, revisá en ${SPEND_FILE} si quedó un cargo "unknown" de más y borrá el bloqueo a mano.`,
      ].join("\n"),
    );
  }
  try {
    return await run();
  } finally {
    await rm(file, { force: true });
  }
}
