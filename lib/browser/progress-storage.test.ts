import { describe, expect, it } from "vitest";
import { createProgressStorage } from "./progress-storage";

function createFakeStorage() {
  const entries = new Map<string, string>();
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
  } as unknown as Storage;
  return { entries, storage };
}

const fail = () => {
  throw new DOMException("", "QuotaExceededError");
};

describe("createProgressStorage", () => {
  it("reads what it wrote, under one versioned key per tour", () => {
    const { entries, storage } = createFakeStorage();
    const progress = createProgressStorage("centro", () => storage);
    expect(progress.read()).toBeNull();
    progress.write("x");
    expect(progress.read()).toBe("x");
    expect([...entries.keys()]).toEqual(["audioguia:progress:v1:centro"]);
  });

  it("each tour keeps its own progress", () => {
    const { storage } = createFakeStorage();
    const centro = createProgressStorage("centro", () => storage);
    const costa = createProgressStorage("costa", () => storage);
    centro.write("x");
    costa.write("y");
    centro.clear();
    expect(centro.read()).toBeNull();
    expect(costa.read()).toBe("y");
  });

  it.each<{ name: string; getStorage: () => Storage }>([
    { name: "is missing", getStorage: () => undefined as unknown as Storage },
    { name: "is null", getStorage: () => null as unknown as Storage },
    { name: "is forbidden", getStorage: fail },
    {
      name: "fails on every call",
      getStorage: () => ({ getItem: fail, setItem: fail, removeItem: fail }) as unknown as Storage,
    },
  ])("does nothing when the storage $name", ({ getStorage }) => {
    const progress = createProgressStorage("centro", getStorage);
    expect(progress.read()).toBeNull();
    expect(() => progress.write("x")).not.toThrow();
    expect(() => progress.clear()).not.toThrow();
  });

  it("a full storage keeps what was already saved", () => {
    const { storage } = createFakeStorage();
    const progress = createProgressStorage("centro", () => storage);
    progress.write("x");
    storage.setItem = fail;
    expect(() => progress.write("y")).not.toThrow();
    expect(progress.read()).toBe("x");
  });
});
