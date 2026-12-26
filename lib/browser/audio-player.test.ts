import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioPlayer } from "./audio-player";
import type { AudioPlayer, AudioPlayerEvent } from "./audio-player";

class FakeAudio extends EventTarget {
  assignedSrcs: string[] = [];
  ended = false;
  pause = vi.fn();
  play = vi.fn(async (): Promise<void> => {});

  get src() {
    return this.assignedSrcs.at(-1) ?? "";
  }

  set src(value: string) {
    this.assignedSrcs.push(value);
  }
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const rejection = (name: string) => new DOMException("", name);

let el: FakeAudio;
let onEvent: ReturnType<typeof vi.fn<(event: AudioPlayerEvent) => void>>;
let player: AudioPlayer;

beforeEach(() => {
  el = new FakeAudio();
  onEvent = vi.fn<(event: AudioPlayerEvent) => void>();
  player = createAudioPlayer(el as unknown as HTMLAudioElement, onEvent);
});

describe("createAudioPlayer", () => {
  it("play sets src on the same element", () => {
    player.play("a", "/a.wav");
    expect(el.src).toBe("/a.wav");
    player.play("b", "/b.wav");
    expect(el.src).toBe("/b.wav");
    expect(el.play).toHaveBeenCalledTimes(2);
  });

  it("playing event maps to audio-playing", () => {
    player.play("a", "/a.wav");
    expect(onEvent).not.toHaveBeenCalled();
    el.dispatchEvent(new Event("playing"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-playing", pointId: "a" }]]);
  });

  it("NotAllowedError maps to audio-blocked", async () => {
    el.play.mockRejectedValueOnce(rejection("NotAllowedError"));
    player.play("a", "/a.wav");
    await flush();
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-blocked", pointId: "a" }]]);
  });

  it("AbortError emits nothing", async () => {
    el.play.mockRejectedValueOnce(rejection("AbortError"));
    player.play("a", "/a.wav");
    await flush();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("other rejections map to audio-failed", async () => {
    el.play.mockRejectedValueOnce(rejection("NotSupportedError"));
    player.play("a", "/a.wav");
    await flush();
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-failed", pointId: "a" }]]);
  });

  it("a late rejection for an old point is dropped", async () => {
    const first = Promise.withResolvers<void>();
    el.play.mockReturnValueOnce(first.promise);
    player.play("a", "/a.wav");
    player.play("b", "/b.wav");
    first.reject(rejection("NotAllowedError"));
    await flush();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("pause at end of track is not audio-paused", () => {
    player.play("a", "/a.wav");
    el.dispatchEvent(new Event("pause"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-paused", pointId: "a" }]]);
    onEvent.mockClear();

    el.ended = true;
    el.dispatchEvent(new Event("pause"));
    expect(onEvent).not.toHaveBeenCalled();
    el.dispatchEvent(new Event("ended"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-ended", pointId: "a" }]]);
  });

  it("error event maps to audio-failed", () => {
    player.play("a", "/a.wav");
    el.dispatchEvent(new Event("error"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-failed", pointId: "a" }]]);
  });

  it("unlock emits no events and reports the result", async () => {
    const started = Promise.withResolvers<void>();
    el.play.mockReturnValueOnce(started.promise);
    const unlocked = player.unlock();
    expect(el.src).toMatch(/^data:audio\/wav;base64,/);
    el.dispatchEvent(new Event("playing"));
    started.resolve();
    expect(await unlocked).toBe(true);
    expect(el.pause).toHaveBeenCalledTimes(1);
    el.dispatchEvent(new Event("pause"));
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("unlock reports false when blocked", async () => {
    el.play.mockRejectedValueOnce(rejection("NotAllowedError"));
    expect(await player.unlock()).toBe(false);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("unlock does not pause a point that started meanwhile", async () => {
    const unlocked = player.unlock();
    player.play("a", "/a.wav");
    await unlocked;
    expect(el.pause).not.toHaveBeenCalled();
  });

  it("unlock silences the point that was playing before", async () => {
    player.play("a", "/a.wav");
    const unlocked = player.unlock();
    el.dispatchEvent(new Event("playing"));
    expect(await unlocked).toBe(true);
    expect(el.pause).toHaveBeenCalledTimes(1);
    el.dispatchEvent(new Event("pause"));
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("pause reaches the element", () => {
    player.play("a", "/a.wav");
    player.pause();
    expect(el.pause).toHaveBeenCalledTimes(1);
  });

  it("resume plays again without changing src", () => {
    player.play("a", "/a.wav");
    player.pause();
    player.resume();
    expect(el.play).toHaveBeenCalledTimes(2);
    expect(el.assignedSrcs).toEqual(["/a.wav"]);
  });

  it("NotAllowedError on resume maps to audio-blocked", async () => {
    player.play("a", "/a.wav");
    await flush();
    el.play.mockRejectedValueOnce(rejection("NotAllowedError"));
    player.resume();
    await flush();
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-blocked", pointId: "a" }]]);
  });

  it("dispose removes listeners", () => {
    player.play("a", "/a.wav");
    player.dispose();
    el.dispatchEvent(new Event("playing"));
    expect(onEvent).not.toHaveBeenCalled();
    expect(el.pause).toHaveBeenCalledTimes(1);
  });

  it("dispose detaches every listener it attached", () => {
    const fresh = new FakeAudio();
    const added = vi.spyOn(fresh, "addEventListener");
    const removed = vi.spyOn(fresh, "removeEventListener");
    createAudioPlayer(fresh as unknown as HTMLAudioElement, onEvent).dispose();
    expect(added.mock.calls.map(([type]) => type).sort()).toEqual([
      "ended",
      "error",
      "pause",
      "playing",
    ]);
    expect(removed.mock.calls).toEqual(added.mock.calls);
  });
});
