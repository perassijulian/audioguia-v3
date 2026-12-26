import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AudioPlayerEvent } from "../browser/audio-player";
import { isPlaying } from "../tour-engine";
import type { EngineEvent, EnginePoint } from "../tour-engine";
import { createTourSession } from "./session";
import type { TourSession } from "./session";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
const B: EnginePoint = { id: "b", lat: -54.8075, lng: -68.306, radiusM: 35 };

const createFakePlayer = () => ({
  unlock: vi.fn(async () => true),
  play: vi.fn<(pointId: string, src: string) => void>(),
  pause: vi.fn(),
  resume: vi.fn(),
  dispose: vi.fn(),
});

let player: ReturnType<typeof createFakePlayer>;
let emit: (event: AudioPlayerEvent) => void;
let session: TourSession;

const at = ({ lat, lng }: EnginePoint): EngineEvent => ({
  type: "position",
  fix: { lat, lng, accuracyM: 5, timestampMs: 0 },
});

const arrive = (point: EnginePoint) => {
  session.dispatch(at(point));
  session.dispatch(at(point));
};

beforeEach(() => {
  player = createFakePlayer();
  session = createTourSession({
    points: [A, B],
    srcFor: (pointId) => `/audio/x/${pointId}.wav`,
    createPlayer: (onEvent) => {
      emit = onEvent;
      return player;
    },
  });
});

describe("createTourSession", () => {
  it("a play action reaches the player with its src", () => {
    arrive(A);
    expect(player.play.mock.calls).toEqual([["a", "/audio/x/a.wav"]]);
  });

  it("player events feed the engine", () => {
    arrive(A);
    expect(isPlaying(session.getState())).toBe(false);
    emit({ type: "audio-playing", pointId: "a" });
    expect(isPlaying(session.getState())).toBe(true);
  });

  it("pause and resume reach the player", () => {
    arrive(A);
    emit({ type: "audio-playing", pointId: "a" });
    session.dispatch({ type: "user-pause" });
    emit({ type: "audio-paused", pointId: "a" });
    session.dispatch({ type: "user-resume" });
    expect(player.pause).toHaveBeenCalledTimes(1);
    expect(player.resume).toHaveBeenCalledTimes(1);
  });

  it("subscribers are notified once per dispatch", () => {
    const listener = vi.fn();
    session.subscribe(listener);
    session.dispatch(at(A));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("subscribers read the new state when notified", () => {
    arrive(A);
    const seenStatuses: string[] = [];
    session.subscribe(() => seenStatuses.push(session.getState().audio.status));
    emit({ type: "audio-playing", pointId: "a" });
    emit({ type: "audio-ended", pointId: "a" });
    expect(seenStatuses).toEqual(["playing", "idle"]);
  });

  it("unsubscribe stops notifications", () => {
    const listener = vi.fn();
    const unsubscribe = session.subscribe(listener);
    unsubscribe();
    session.dispatch(at(A));
    expect(listener).not.toHaveBeenCalled();
  });

  it("dispose disposes the player", () => {
    session.dispose();
    expect(player.dispose).toHaveBeenCalledTimes(1);
  });
});

describe("audio-failed reported twice for the same point", () => {
  it("leaves the point failed and asks for nothing else", () => {
    arrive(A);
    emit({ type: "audio-failed", pointId: "a" });
    const afterFirst = session.getState();
    expect(afterFirst.audio).toEqual({ status: "failed", pointId: "a" });

    emit({ type: "audio-failed", pointId: "a" });
    expect(session.getState()).toEqual(afterFirst);
    expect(player.play).toHaveBeenCalledTimes(1);
  });

  it("does not disturb the pending point that started after the first one", () => {
    arrive(A);
    arrive(B);
    emit({ type: "audio-failed", pointId: "a" });
    const afterFirst = session.getState();
    expect(afterFirst.audio).toEqual({ status: "requested", pointId: "b" });

    emit({ type: "audio-failed", pointId: "a" });
    expect(session.getState()).toEqual(afterFirst);
    expect(player.play.mock.calls.map(([pointId]) => pointId)).toEqual(["a", "b"]);
  });
});
