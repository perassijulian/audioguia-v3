import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdFiles } from "./files-in-use";

class FakeLocks {
  held: { name: string }[] = [];

  async request(name: string, options: LockOptions, run: () => Promise<void>) {
    if (options.mode !== "shared") throw new Error("only shared locks can overlap");
    const lock = { name };
    this.held.push(lock);
    await run();
    this.held.splice(this.held.indexOf(lock), 1);
  }

  async query() {
    return { held: [...this.held] };
  }
}

let fake: FakeLocks;
let locks: LockManager;

beforeEach(() => {
  fake = new FakeLocks();
  locks = fake as unknown as LockManager;
});

afterEach(() => vi.unstubAllGlobals());

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("holdFiles", () => {
  it("a single tab does not share the files", async () => {
    expect(await holdFiles("centro", locks).isShared()).toBe(false);
  });

  it("two tabs of the same tour share them until one is released", async () => {
    const first = holdFiles("centro", locks);
    const second = holdFiles("centro", locks);
    expect(await first.isShared()).toBe(true);
    second.release();
    await flush();
    expect(await first.isShared()).toBe(false);
  });

  it("another tour does not count", async () => {
    holdFiles("costa", locks);
    expect(await holdFiles("centro", locks).isShared()).toBe(false);
  });

  it("when it cannot know, it says they are shared", async () => {
    vi.stubGlobal("navigator", {});
    expect(await holdFiles("centro").isShared()).toBe(true);
    const fail = async () => {
      throw new DOMException("", "SecurityError");
    };
    const forbidden = { request: fail, query: fail } as unknown as LockManager;
    expect(await holdFiles("centro", forbidden).isShared()).toBe(true);
  });
});
