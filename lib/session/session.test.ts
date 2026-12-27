import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioPlayer } from "../browser/audio-player";
import type { AudioPlayerEvent, AudioTimeline } from "../browser/audio-player";
import { FakeAudio } from "../browser/fake-audio";
import { isPlaying } from "../tour-engine";
import type { EngineEvent, EnginePoint } from "../tour-engine";
import { headline } from "./headline";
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

describe("a paused point taken to its end with another one pending", () => {
  it.each(["ended", "seeked"])("a late %s does not end the second one", (lateEvent) => {
    const el = new FakeAudio();
    let timeline!: AudioTimeline;
    session = createTourSession({
      points: [A, B],
      srcFor: (pointId) => pointId,
      createPlayer: (onEvent) => {
        const realPlayer = createAudioPlayer(el as unknown as HTMLAudioElement, onEvent);
        timeline = realPlayer;
        return realPlayer;
      },
    });
    arrive(A);
    el.dispatchEvent(new Event("playing"));
    arrive(B);
    // By the system: a pause by hand would hold the second one.
    el.dispatchEvent(new Event("pause"));
    el.duration = 100;
    timeline.seekTo(100);
    expect(session.getState().audio).toEqual({ status: "requested", pointId: "b" });

    el.dispatchEvent(new Event(lateEvent));
    expect(session.getState().audio).toEqual({ status: "requested", pointId: "b" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });
});

describe("point outcomes", () => {
  it("nothing is recorded before an audio plays or fails", () => {
    arrive(A);
    expect(session.getOutcomes()).toEqual({});
  });

  it("a point that sounded is heard", () => {
    arrive(A);
    emit({ type: "audio-playing", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });

  it("a point taken to its end before it sounded is heard", () => {
    arrive(A);
    session.dispatch({ type: "user-pause" });
    emit({ type: "audio-ended", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
    expect(session.getState().audio).toEqual({ status: "idle" });
  });

  it.each(["audio-failed", "audio-blocked"] as const)(
    "%s halfway marks the point while the pending one plays",
    (type) => {
      arrive(A);
      emit({ type: "audio-playing", pointId: "a" });
      arrive(B);
      emit({ type, pointId: "a" });
      emit({ type: "audio-playing", pointId: "b" });

      expect(player.play.mock.calls.map(([pointId]) => pointId)).toEqual(["a", "b"]);
      expect(session.getState().audio).toEqual({ status: "playing", pointId: "b" });
      expect(session.getOutcomes()).toEqual({ a: "heard-and-failed", b: "heard" });
    },
  );

  it("the mark stays while the point is requested again and goes away when it sounds", () => {
    arrive(A);
    emit({ type: "audio-failed", pointId: "a" });
    session.dispatch({ type: "user-play", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "failed" });
    emit({ type: "audio-playing", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });

  it("goes back to heard when it sounds again after failing", () => {
    arrive(A);
    emit({ type: "audio-playing", pointId: "a" });
    emit({ type: "audio-failed", pointId: "a" });
    emit({ type: "audio-failed", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard-and-failed" });
    session.dispatch({ type: "user-play", pointId: "a" });
    emit({ type: "audio-playing", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });

  it("a late event from a point that is no longer current changes nothing", () => {
    arrive(A);
    emit({ type: "audio-playing", pointId: "a" });
    session.dispatch({ type: "user-play", pointId: "b" });
    emit({ type: "audio-failed", pointId: "a" });
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });

  it("keeps the same object while nothing changes", () => {
    arrive(A);
    emit({ type: "audio-playing", pointId: "a" });
    const outcomes = session.getOutcomes();
    session.dispatch(at(A));
    emit({ type: "audio-playing", pointId: "a" });
    expect(session.getOutcomes()).toBe(outcomes);
  });

  it("subscribers read the new outcome when notified", () => {
    arrive(A);
    const seen: unknown[] = [];
    session.subscribe(() => seen.push(session.getOutcomes()));
    emit({ type: "audio-failed", pointId: "a" });
    expect(seen).toEqual([{ a: "failed" }]);
  });
});

describe("resumed session", () => {
  beforeEach(() => {
    session = createTourSession({
      points: [A, B],
      heardIds: ["a"],
      srcFor: (pointId) => pointId,
      createPlayer: (onEvent) => {
        emit = onEvent;
        return player;
      },
    });
  });

  it("starts with the saved points as heard", () => {
    expect(session.getOutcomes()).toEqual({ a: "heard" });
  });

  it("only the points not heard yet play on arrival", () => {
    arrive(A);
    expect(player.play).not.toHaveBeenCalled();
    arrive(B);
    expect(player.play.mock.calls).toEqual([["b", "b"]]);
  });

  it("the next point is the one after the saved ones", () => {
    expect(headline(session.getState(), session.getOutcomes())).toEqual({
      label: "Próximo punto",
      pointId: "b",
    });
  });
});
