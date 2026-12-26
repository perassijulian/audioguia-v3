import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAKE_CONTROL } from "../offline/messages";
import { connectWorker } from "./offline-worker";

class FakeContainer extends EventTarget {
  controller: object | null = null;
  active = { postMessage: vi.fn<(message: string) => void>() };
  registration: { active: object } | undefined = { active: this.active };
  ready: Promise<unknown> = Promise.resolve(this.registration);
  getRegistration = async () => this.registration;

  takeControl() {
    this.controller = this.active;
    this.dispatchEvent(new Event("controllerchange"));
  }
}

let container: FakeContainer;
const connect = () => connectWorker(container as unknown as ServiceWorkerContainer);

beforeEach(() => {
  vi.useFakeTimers();
  container = new FakeContainer();
});

afterEach(() => vi.useRealTimers());

describe("connectWorker", () => {
  it("is connected when the worker already controls the page", async () => {
    container.controller = container.active;
    expect(await connect()).toBe(true);
    expect(container.active.postMessage).not.toHaveBeenCalled();
  });

  it("is not connected when no worker was ever registered", async () => {
    container.registration = undefined;
    container.ready = new Promise(() => {});
    expect(await connect()).toBe(false);
  });

  it("asks the worker to take control of a page it does not control", async () => {
    container.active.postMessage.mockImplementation(() => container.takeControl());
    expect(await connect()).toBe(true);
    expect(container.active.postMessage).toHaveBeenCalledExactlyOnceWith(TAKE_CONTROL);
  });

  it("is connected if the worker takes control by itself before being ready", async () => {
    container.ready = new Promise(() => {});
    const connected = connect();
    await vi.advanceTimersByTimeAsync(10);
    container.takeControl();
    expect(await connected).toBe(true);
  });

  it.each([
    { name: "never answers", ready: () => Promise.resolve({ active: container.active }) },
    { name: "never installs", ready: () => new Promise(() => {}) },
  ])("gives up when the worker $name", async ({ ready }) => {
    container.ready = ready();
    const connected = connect();
    await vi.advanceTimersByTimeAsync(10000);
    expect(await connected).toBe(false);
  });

  it("is not connected when the browser forbids it", async () => {
    container.getRegistration = async () => {
      throw new DOMException("", "SecurityError");
    };
    expect(await connect()).toBe(false);
  });
});
