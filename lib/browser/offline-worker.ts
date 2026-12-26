import { TAKE_CONTROL } from "../offline/messages";

const CONNECT_TIMEOUT_MS = 10000;

// Next.js compiles the worker because it finds this exact call: the arguments cannot be variables.
export function registerWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(
    new URL("../offline/service-worker.ts", import.meta.url),
    { scope: "/recorridos/", updateViaCache: "none" },
  );
}

// Only a worker that controls the page answers its audios. A forced reload leaves it out, so it
// has to be asked.
export async function connectWorker(
  container: ServiceWorkerContainer = navigator.serviceWorker,
): Promise<boolean> {
  if (container.controller) return true;

  const listening = new AbortController();
  const controlled = new Promise<boolean>((resolve) => {
    container.addEventListener("controllerchange", () => resolve(true), {
      signal: listening.signal,
    });
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(false), CONNECT_TIMEOUT_MS);
  });
  const askForControl = async () => {
    if (!(await container.getRegistration())) return false;
    const { active } = await container.ready;
    active?.postMessage(TAKE_CONTROL);
    return controlled;
  };

  try {
    return await Promise.race([askForControl(), controlled, timeout]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    listening.abort();
  }
}
