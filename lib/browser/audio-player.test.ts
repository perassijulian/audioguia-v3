import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioPlayer } from "./audio-player";
import type { AudioPlayer, AudioPlayerEvent, AudioTimeline } from "./audio-player";
import { FakeAudio } from "./fake-audio";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const rejection = (name: string) => new DOMException("", name);

let el: FakeAudio;
let onEvent: ReturnType<typeof vi.fn<(event: AudioPlayerEvent) => void>>;
let player: AudioPlayer & AudioTimeline;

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
    expect(added.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(["ended", "error", "pause", "playing", "timeupdate", "seeked"]),
    );
    expect(removed.mock.calls).toEqual(added.mock.calls);
  });
});

describe("progress of the audio", () => {
  const load = (durationS: number) => {
    el.duration = durationS;
    el.dispatchEvent(new Event("durationchange"));
  };
  const advanceTo = (positionS: number) => {
    el.currentTime = positionS;
    el.dispatchEvent(new Event("timeupdate"));
  };

  beforeEach(() => {
    player.play("a", "/a.wav");
  });

  it("is what the element reports", () => {
    expect(player.getProgress()).toEqual({ positionS: 0, durationS: null });
    load(100);
    advanceTo(12.5);
    expect(player.getProgress()).toEqual({ positionS: 12.5, durationS: 100 });
  });

  it.each([NaN, Infinity, 0])("a duration of %s is unknown", (durationS) => {
    load(durationS);
    expect(player.getProgress().durationS).toBeNull();
  });

  it("starts again with another point", () => {
    load(100);
    advanceTo(50);
    player.play("b", "/b.wav");
    expect(player.getProgress()).toEqual({ positionS: 0, durationS: null });
  });

  it("does not show the silence that unlocks the audio", () => {
    void player.unlock();
    load(0.1);
    expect(player.getProgress()).toEqual({ positionS: 0, durationS: null });
  });

  it("notifies only what changed, with the same object while nothing does", () => {
    const listener = vi.fn();
    const unsubscribe = player.subscribeToProgress(listener);
    load(100);
    const progress = player.getProgress();
    el.dispatchEvent(new Event("timeupdate"));
    expect(player.getProgress()).toBe(progress);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    advanceTo(1);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("skips from where the element is", () => {
    load(100);
    advanceTo(40);
    player.skip(15);
    expect(el.currentTime).toBe(55);
    player.skip(-15);
    player.skip(-15);
    expect(el.currentTime).toBe(25);
    expect(player.getProgress().positionS).toBe(25);
  });

  it("skips stop at the beginning and at the end", () => {
    el.paused = false;
    load(100);
    advanceTo(10);
    player.skip(-15);
    expect(el.currentTime).toBe(0);
    advanceTo(95);
    player.skip(15);
    expect(el.currentTime).toBe(100);
  });

  it("does not move while the duration is unknown", () => {
    player.skip(15);
    player.seekTo(30);
    load(Infinity);
    player.seekTo(30);
    expect(el.currentTime).toBe(0);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("moving while paused does not play", () => {
    load(100);
    el.play.mockClear();
    player.seekTo(30);
    el.dispatchEvent(new Event("seeked"));
    expect(el.currentTime).toBe(30);
    expect(el.play).not.toHaveBeenCalled();
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("moving to the end while paused ends the point, because browsers may not say it", () => {
    load(100);
    player.seekTo(120);
    expect(el.currentTime).toBe(100);
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-ended", pointId: "a" }]]);
  });

  it("moving to the end while it sounds leaves the end to the element", () => {
    el.paused = false;
    load(100);
    player.seekTo(100);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("something outside the page can also take a paused audio to its end", () => {
    load(100);
    el.currentTime = 100;
    el.ended = true;
    el.dispatchEvent(new Event("seeked"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-ended", pointId: "a" }]]);
  });
});

describe("an end that does not belong to the audio", () => {
  it("is ignored when it arrives after the change to another point", () => {
    player.play("a", "/a.wav");
    el.dispatchEvent(new Event("playing"));
    player.play("b", "/b.wav");
    onEvent.mockClear();
    el.dispatchEvent(new Event("ended"));
    el.dispatchEvent(new Event("seeked"));
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("does not hide the real one, even if the element stopped a bit before its end", () => {
    player.play("a", "/a.wav");
    el.dispatchEvent(new Event("playing"));
    onEvent.mockClear();
    el.dispatchEvent(new Event("ended"));
    expect(onEvent.mock.calls).toEqual([[{ type: "audio-ended", pointId: "a" }]]);
  });
});
