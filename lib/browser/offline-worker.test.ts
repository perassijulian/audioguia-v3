import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAKE_CONTROL } from "../offline/messages";
import { connectWorker, registerWorker, removeAppWorkers } from "./offline-worker";

const ORIGIN = "https://guia.test";

interface FakeRegistration {
  scope: string;
  active: { scriptURL: string; postMessage: (message: string) => void };
  unregister: () => Promise<boolean>;
}

// Like the browser: a worker only reaches the pages whose creation URL is inside its scope. That
// URL is the one of the first page of the visit, and following links does not change it.
class FakeContainer extends EventTarget {
  controller: object | null = null;
  registrations: FakeRegistration[] = [];
  readonly messages: string[] = [];
  readonly #creationUrl: string;
  readonly #claimsWhenAsked: boolean;
  #resolveReady: (registration: FakeRegistration) => void = () => {};
  readonly ready = new Promise<FakeRegistration>((resolve) => {
    this.#resolveReady = resolve;
  });

  constructor(creationPath: string, { claimsWhenAsked = true } = {}) {
    super();
    this.#creationUrl = ORIGIN + creationPath;
    this.#claimsWhenAsked = claimsWhenAsked;
  }

  #reaches = ({ scope }: FakeRegistration) => this.#creationUrl.startsWith(scope);

  async register(_script: URL, { scope }: { scope: string }) {
    return this.install(scope);
  }

  install(scope: string, scriptPath = "/_next/static/service-worker/root.js") {
    const registration: FakeRegistration = {
      scope: ORIGIN + scope,
      active: {
        scriptURL: ORIGIN + scriptPath,
        postMessage: (message) => {
          this.messages.push(message);
          if (this.#claimsWhenAsked) this.claim(registration);
        },
      },
      unregister: vi.fn(async () => true),
    };
    this.registrations.push(registration);
    if (this.#reaches(registration)) this.#resolveReady(registration);
    return registration;
  }

  claim(registration: FakeRegistration) {
    if (!this.#reaches(registration)) return;
    this.controller = registration.active;
    this.dispatchEvent(new Event("controllerchange"));
  }

  getRegistration = async () => this.registrations.find(this.#reaches);
  getRegistrations = async () => this.registrations;
}

const asContainer = (container: FakeContainer) => container as unknown as ServiceWorkerContainer;
const connect = (container: FakeContainer) => connectWorker(asContainer(container));

async function connectAfterTimeout(container: FakeContainer) {
  const connected = connect(container);
  await vi.advanceTimersByTimeAsync(10000);
  return connected;
}

beforeEach(() => void vi.useFakeTimers());

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("registerWorker", () => {
  it.each(["/", "/recorridos/centro", "/recorridos/centro/en-vivo"])(
    "its worker reaches a visit that began in %s",
    async (creationPath) => {
      const container = new FakeContainer(creationPath);
      vi.stubGlobal("navigator", { serviceWorker: container });
      await registerWorker();
      expect(await connectAfterTimeout(container)).toBe(true);
    },
  );
});

describe("connectWorker", () => {
  it("is connected when the worker already controls the page", async () => {
    const container = new FakeContainer("/");
    container.claim(container.install("/"));
    expect(await connect(container)).toBe(true);
    expect(container.messages).toEqual([]);
  });

  it("is not connected when no worker was ever registered", async () => {
    expect(await connect(new FakeContainer("/"))).toBe(false);
  });

  it("asks the worker to take control of a page it does not control", async () => {
    const container = new FakeContainer("/");
    container.install("/");
    expect(await connect(container)).toBe(true);
    expect(container.messages).toEqual([TAKE_CONTROL]);
  });

  it("is connected if the worker takes control by itself", async () => {
    const container = new FakeContainer("/", { claimsWhenAsked: false });
    const registration = container.install("/");
    const connected = connect(container);
    await vi.advanceTimersByTimeAsync(10);
    container.claim(registration);
    expect(await connected).toBe(true);
  });

  it("gives up when the worker never answers", async () => {
    const container = new FakeContainer("/", { claimsWhenAsked: false });
    container.install("/");
    expect(await connectAfterTimeout(container)).toBe(false);
  });

  it("gives up when the worker never installs", async () => {
    const container = new FakeContainer("/");
    container.getRegistration = async () => ({}) as FakeRegistration;
    expect(await connectAfterTimeout(container)).toBe(false);
  });

  it("is not connected when the browser forbids it", async () => {
    const container = new FakeContainer("/");
    container.getRegistration = async () => {
      throw new DOMException("", "SecurityError");
    };
    expect(await connect(container)).toBe(false);
  });
});

describe("removeAppWorkers", () => {
  it("removes the worker of this app and no other", async () => {
    const container = new FakeContainer("/");
    const own = container.install("/");
    const other = container.install("/", "/sw.js");
    await removeAppWorkers(asContainer(container));
    expect(own.unregister).toHaveBeenCalledTimes(1);
    expect(other.unregister).not.toHaveBeenCalled();
  });

  it("does nothing when the browser forbids it", async () => {
    const container = new FakeContainer("/");
    container.getRegistrations = async () => {
      throw new DOMException("", "SecurityError");
    };
    await expect(removeAppWorkers(asContainer(container))).resolves.toBeUndefined();
  });
});
