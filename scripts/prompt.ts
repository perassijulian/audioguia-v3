import { createInterface } from "node:readline";

type Input = NodeJS.ReadableStream & { setRawMode?: (isRaw: boolean) => unknown };

const QUIET_MS = 150;
const CLOSING_KEYS = /[\u0003\u0004]/;

/** Tira lo que ya estaba tecleado. Devuelve `false` si la entrada se cerró o pidieron salir. */
function discardPending(input: Input): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (isOpen: boolean) => {
      clearTimeout(timer);
      input.off("data", onData);
      input.off("end", onEnd);
      input.pause();
      input.setRawMode?.(false);
      resolve(isOpen);
    };
    const onQuiet = () => finish(true);
    const onEnd = () => finish(false);
    const onData = (chunk: Buffer | string) => {
      if (CLOSING_KEYS.test(String(chunk))) return finish(false);
      clearTimeout(timer);
      timer = setTimeout(onQuiet, QUIET_MS);
    };
    let timer = setTimeout(onQuiet, QUIET_MS);
    // Sin modo crudo, una línea a medio escribir quedaría guardada en la terminal.
    input.setRawMode?.(true);
    input.on("data", onData);
    input.on("end", onEnd);
    input.resume();
  });
}

/** Pregunta y acepta solo lo tecleado después. Devuelve `null` si la terminal se cerró. */
export async function askFresh(
  question: string,
  { input, output }: { input: Input; output: NodeJS.WritableStream },
): Promise<string | null> {
  if (!(await discardPending(input))) return null;
  const prompt = createInterface({ input, output });
  return new Promise((resolve) => {
    prompt.once("close", () => resolve(null));
    prompt.question(question, (answer) => {
      resolve(answer);
      prompt.close();
    });
  });
}
