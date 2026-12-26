import { describe, expect, it, vi } from "vitest";
import type { AudioPlayerEvent } from "../browser/audio-player";
import type { EnginePoint } from "../tour-engine";
import { heardIdsIn, onHeardChange, parseProgress, serializeProgress } from "./progress";
import { createTourSession } from "./session";

const POINT_IDS = ["a", "b", "c"];

describe("parseProgress", () => {
  it("reads back what was serialized", () => {
    expect(parseProgress(serializeProgress(["a", "c"]), POINT_IDS)).toEqual(["a", "c"]);
  });

  it.each<{ name: string; raw: string | null }>([
    { name: "nothing saved", raw: null },
    { name: "empty text", raw: "" },
    { name: "cut JSON", raw: '{"heardIds":["a"' },
    { name: "null", raw: "null" },
    { name: "a number", raw: "3" },
    { name: "a bare list", raw: '["a"]' },
    { name: "another shape", raw: '{"triggered":["a"]}' },
    { name: "ids that are not a list", raw: '{"heardIds":"abc"}' },
    { name: "a list with something else inside", raw: '{"heardIds":["a",{"id":"b"}]}' },
  ])("discards $name", ({ raw }) => {
    expect(parseProgress(raw, POINT_IDS)).toEqual([]);
  });

  it("ignores unknown and repeated ids", () => {
    const raw = serializeProgress(["gone", "b", "b", "a"]);
    expect(parseProgress(raw, POINT_IDS)).toEqual(["a", "b"]);
  });
});

describe("serializeProgress", () => {
  it("saves the ids and nothing else", () => {
    expect(JSON.parse(serializeProgress(["a"]))).toEqual({ heardIds: ["a"] });
  });
});

describe("heardIdsIn", () => {
  it("leaves out the failed points", () => {
    expect(heardIdsIn({ a: "heard", b: "failed", c: "heard" })).toEqual(["a", "c"]);
  });
});

describe("onHeardChange", () => {
  const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
  const B: EnginePoint = { id: "b", lat: -54.8075, lng: -68.306, radiusM: 35 };

  function setup(heardIds: string[] = []) {
    let emit!: (event: AudioPlayerEvent) => void;
    const session = createTourSession({
      points: [A, B],
      heardIds,
      srcFor: (pointId) => pointId,
      createPlayer: (onEvent) => {
        emit = onEvent;
        return {
          unlock: async () => true,
          play: () => {},
          pause: () => {},
          resume: () => {},
          dispose: () => {},
        };
      },
    });
    const save = vi.fn<(ids: string[]) => void>();
    onHeardChange(session, save);
    const play = (pointId: string) => session.dispatch({ type: "user-play", pointId });
    return { session, save, play, emit };
  }

  it("reports a point when it sounds, not when it is requested", () => {
    const { save, play, emit } = setup();
    play("a");
    expect(save).not.toHaveBeenCalled();
    emit({ type: "audio-playing", pointId: "a" });
    expect(save.mock.calls).toEqual([[["a"]]]);
  });

  it("adds to the points it was resumed with", () => {
    const { save, play, emit } = setup(["a"]);
    expect(save).not.toHaveBeenCalled();
    play("b");
    emit({ type: "audio-playing", pointId: "b" });
    expect(save.mock.calls).toEqual([[["a", "b"]]]);
  });

  it("reports nothing while the outcomes stay the same", () => {
    const { session, save, play, emit } = setup();
    play("a");
    emit({ type: "audio-playing", pointId: "a" });
    session.dispatch({
      type: "position",
      fix: { lat: 0, lng: 0, accuracyM: 5, timestampMs: 0 },
    });
    emit({ type: "audio-ended", pointId: "a" });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("a failed point is not reported as heard", () => {
    const { save, play, emit } = setup(["a"]);
    play("b");
    emit({ type: "audio-failed", pointId: "b" });
    expect(save.mock.calls).toEqual([[["a"]]]);
  });

  it.each(["audio-failed", "audio-blocked"] as const)(
    "a point that sounded stays heard after %s",
    (type) => {
      const { save, play, emit } = setup();
      play("a");
      emit({ type: "audio-playing", pointId: "a" });
      emit({ type, pointId: "a" });
      expect(save).toHaveBeenLastCalledWith(["a"]);
    },
  );

  it.each(["audio-failed", "audio-blocked"] as const)(
    "a saved point stays heard when repeating it ends in %s",
    (type) => {
      const { save, play, emit } = setup(["a"]);
      play("a");
      emit({ type, pointId: "a" });
      play("b");
      emit({ type: "audio-playing", pointId: "b" });
      expect(save).toHaveBeenLastCalledWith(["a", "b"]);
    },
  );
});
