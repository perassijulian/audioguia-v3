import { describe, expect, it } from "vitest";
import { createEngine, currentPointId, isPlaying, step } from "./engine";
import * as publicApi from "./index";
import type { EngineAction, EngineEvent, EnginePoint, EngineState, PositionFix } from "./types";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
const B: EnginePoint = { id: "b", lat: -54.8075, lng: -68.306, radiusM: 35 };
const C: EnginePoint = { id: "c", lat: -54.8075, lng: -68.308, radiusM: 35 };
const FAR = { lat: -54.8, lng: -68.3 };

const fix = (p: { lat: number; lng: number }, accuracyM = 10): PositionFix => ({
  lat: p.lat,
  lng: p.lng,
  accuracyM,
  timestampMs: 0,
});

const pos = (p: { lat: number; lng: number }, accuracyM = 10): EngineEvent => ({
  type: "position",
  fix: fix(p, accuracyM),
});
const arrive = (p: EnginePoint): EngineEvent[] => [pos(p), pos(p)];
const playing = (pointId: string): EngineEvent => ({ type: "audio-playing", pointId });
const paused = (pointId: string): EngineEvent => ({ type: "audio-paused", pointId });
const ended = (pointId: string): EngineEvent => ({ type: "audio-ended", pointId });
const blocked = (pointId: string): EngineEvent => ({ type: "audio-blocked", pointId });
const failed = (pointId: string): EngineEvent => ({ type: "audio-failed", pointId });
const userPlay = (pointId: string): EngineEvent => ({ type: "user-play", pointId });
const userPause: EngineEvent = { type: "user-pause" };
const userResume: EngineEvent = { type: "user-resume" };

const play = (pointId: string): EngineAction => ({ type: "play", pointId });
const pause: EngineAction = { type: "pause" };
const resume: EngineAction = { type: "resume" };

const run = (events: EngineEvent[], from: EngineState = createEngine([A, B, C])) =>
  events.reduce(
    (acc, event) => {
      const result = step(acc.state, event);
      return { state: result.state, actions: [...acc.actions, ...result.actions] };
    },
    { state: from, actions: [] as EngineAction[] },
  );

const PLAYING_A = [...arrive(A), playing("a")];
const B_QUEUED = [...PLAYING_A, ...arrive(B)];
const B_MISSED = [...B_QUEUED, pos(FAR), ended("a")];
const PAUSED_WITH_B_QUEUED = [...PLAYING_A, userPause, paused("a"), ...arrive(B)];
const EXTERNAL_PAUSE_WITH_B_QUEUED = [...PLAYING_A, paused("a"), ...arrive(B)];

describe("auto trigger", () => {
  it.each<{ name: string; events: EngineEvent[]; expected: EngineAction[] }>([
    { name: "one fix does not trigger", events: [pos(A)], expected: [] },
    {
      name: "a point triggers only once",
      events: [...PLAYING_A, ended("a"), pos(FAR), ...arrive(A)],
      expected: [play("a")],
    },
    {
      name: "pending plays when audio ends and still inside",
      events: [...B_QUEUED, ended("a")],
      expected: [play("a"), play("b")],
    },
    {
      name: "a missed point triggers on a later visit",
      events: [...B_MISSED, ...arrive(B)],
      expected: [play("a"), play("b")],
    },
    {
      name: "failed audio does not block the next point",
      events: [...arrive(A), failed("a"), ...arrive(B)],
      expected: [play("a"), play("b")],
    },
    {
      name: "blocked audio does not block the next point",
      events: [...arrive(A), blocked("a"), ...arrive(B)],
      expected: [play("a"), play("b")],
    },
    {
      name: "pending plays as soon as the current audio fails",
      events: [...B_QUEUED, failed("a")],
      expected: [play("a"), play("b")],
    },
    {
      name: "pending plays as soon as the current audio is blocked",
      events: [...arrive(A), ...arrive(B), blocked("a")],
      expected: [play("a"), play("b")],
    },
    {
      name: "a failed point is not retried on its own",
      events: [...arrive(A), failed("a"), pos(A)],
      expected: [play("a")],
    },
    {
      name: "a blocked point is not retried on its own",
      events: [...arrive(A), blocked("a"), pos(A)],
      expected: [play("a")],
    },
    {
      name: "skipped points do not matter",
      events: [...PLAYING_A, ended("a"), ...arrive(C)],
      expected: [play("a"), play("c")],
    },
    {
      name: "a GPS jump does not trigger",
      events: [pos(A), pos(FAR), pos(A)],
      expected: [],
    },
    {
      name: "bad accuracy never triggers",
      events: [pos(A, 80), pos(A, 80), pos(A, 80)],
      expected: [],
    },
  ])("$name", ({ events, expected }) => {
    expect(run(events).actions).toEqual(expected);
  });

  it("arriving triggers play", () => {
    const { state, actions } = run(arrive(A));
    expect(actions).toEqual([play("a")]);
    expect(state.audio).toEqual({ status: "requested", pointId: "a" });
    expect(state.triggeredIds).toEqual(["a"]);
    expect(isPlaying(state)).toBe(false);
  });

  it("does not interrupt, queues the next point", () => {
    const { state, actions } = run(B_QUEUED);
    expect(actions).toEqual([play("a")]);
    expect(state.pendingId).toBe("b");
    expect(state.triggeredIds).toEqual(["a"]);
  });

  it("queues the next point while the current one is only requested", () => {
    const { state, actions } = run([...arrive(A), ...arrive(B)]);
    expect(actions).toEqual([play("a")]);
    expect(state.pendingId).toBe("b");
  });

  it("clears pending once it plays", () => {
    expect(run([...B_QUEUED, ended("a")]).state.pendingId).toBeNull();
  });

  it("drops pending as soon as the person leaves", () => {
    expect(run([...B_QUEUED, pos(FAR)]).state.pendingId).toBeNull();
  });

  it("pending is dropped if the person left", () => {
    const { state, actions } = run(B_MISSED);
    expect(actions).toEqual([play("a")]);
    expect(state.pendingId).toBeNull();
    expect(state.triggeredIds).not.toContain("b");
  });

  it("takes the first confirmed point that has not triggered yet", () => {
    const overlapping = createEngine([A, { ...A, id: "a2" }, { ...A, id: "a3" }]);
    const first = run(arrive(A), overlapping);
    expect(first.actions).toEqual([play("a")]);

    const second = run([ended("a")], first.state);
    expect(second.actions).toEqual([play("a2")]);
  });
});

describe("audio events", () => {
  it("playing comes from the audio element", () => {
    expect(isPlaying(run(PLAYING_A).state)).toBe(true);
  });

  it("blocked play is not playing", () => {
    const { state } = run([...arrive(A), blocked("a")]);
    expect(state.audio).toEqual({ status: "blocked", pointId: "a" });
    expect(isPlaying(state)).toBe(false);
  });

  it("failed audio is reported as failed", () => {
    const { state } = run([...arrive(A), failed("a")]);
    expect(state.audio).toEqual({ status: "failed", pointId: "a" });
    expect(isPlaying(state)).toBe(false);
  });

  it("ended audio goes back to idle", () => {
    expect(run([...PLAYING_A, ended("a")]).state.audio).toEqual({ status: "idle" });
  });

  it("a pause the user did not ask for holds the queue", () => {
    const { state, actions } = run(EXTERNAL_PAUSE_WITH_B_QUEUED);
    expect(actions).toEqual([play("a")]);
    expect(state.audio).toEqual({ status: "paused", pointId: "a" });
    expect(state.userPaused).toBe(false);
    expect(state.pendingId).toBe("b");
  });

  it("stale audio events are ignored", () => {
    const { state } = run([...PLAYING_A, ended("b")]);
    expect(state.audio).toEqual({ status: "playing", pointId: "a" });
  });

  it.each<{ name: string; before: EngineEvent[]; event: EngineEvent }>([
    { name: "playing", before: arrive(A), event: playing("b") },
    { name: "paused", before: PLAYING_A, event: paused("b") },
    { name: "blocked", before: PLAYING_A, event: blocked("b") },
    { name: "failed", before: PLAYING_A, event: failed("b") },
    { name: "ended while idle", before: [], event: ended("b") },
  ])("$name from another point changes nothing", ({ before, event }) => {
    const { state } = run(before);
    expect(step(state, event)).toEqual({ state, actions: [] });
  });

  it.each<{ name: string; before: EngineEvent[]; status: string }>([
    { name: "a pause event before playing is ignored", before: arrive(A), status: "requested" },
    {
      name: "a pause event after a block is ignored",
      before: [...arrive(A), blocked("a")],
      status: "blocked",
    },
    {
      name: "a pause event after a failure is ignored",
      before: [...arrive(A), failed("a")],
      status: "failed",
    },
  ])("$name", ({ before, status }) => {
    expect(run([...before, paused("a")]).state.audio).toEqual({ status, pointId: "a" });
  });
});

describe("manual play", () => {
  it("manual play works without GPS", () => {
    const { state, actions } = run([userPlay("c")]);
    expect(actions).toEqual([play("c")]);
    expect(state.audio).toEqual({ status: "requested", pointId: "c" });
  });

  it("plays any point in any order", () => {
    const { actions } = run([userPlay("c"), userPlay("a"), userPlay("b"), userPlay("a")]);
    expect(actions).toEqual([play("c"), play("a"), play("b"), play("a")]);
  });

  it("manual play counts as triggered", () => {
    const { actions } = run([userPlay("c"), playing("c"), ended("c"), ...arrive(C)]);
    expect(actions).toEqual([play("c")]);
  });

  it("repeating a point keeps it once in triggeredIds", () => {
    expect(run([userPlay("c"), userPlay("c")]).state.triggeredIds).toEqual(["c"]);
  });

  it("manual play interrupts", () => {
    const { state, actions } = run([...PLAYING_A, userPlay("b")]);
    expect(actions).toEqual([play("a"), play("b")]);
    expect(state.audio).toEqual({ status: "requested", pointId: "b" });
  });

  it.each([
    { name: "blocked point can be retried by hand", event: blocked("a") },
    { name: "failed point can be retried by hand", event: failed("a") },
  ])("$name", ({ event }) => {
    expect(run([...arrive(A), event, userPlay("a")]).actions).toEqual([play("a"), play("a")]);
  });

  it("manual play lifts a manual pause", () => {
    const { state, actions } = run([userPause, userPlay("c"), ended("c"), ...arrive(A)]);
    expect(state.userPaused).toBe(false);
    expect(actions).toEqual([play("c"), play("a")]);
  });

  it("playing the pending point by hand clears pending", () => {
    const { state, actions } = run([...B_QUEUED, userPlay("b")]);
    expect(actions).toEqual([play("a"), play("b")]);
    expect(state.pendingId).toBeNull();
  });

  it("playing another point by hand keeps pending", () => {
    expect(run([...B_QUEUED, userPlay("c")]).state.pendingId).toBe("b");
  });

  it("unknown point id is ignored", () => {
    const { state, actions } = run([userPlay("zzz")]);
    expect(actions).toEqual([]);
    expect(state).toEqual(createEngine([A, B, C]));
  });
});

describe("manual pause and resume", () => {
  it("manual pause stops auto triggers", () => {
    const { state, actions } = run(PAUSED_WITH_B_QUEUED);
    expect(actions).toEqual([play("a"), pause]);
    expect(state.pendingId).toBe("b");
  });

  it("resume continues, then plays pending", () => {
    const { state } = run(PAUSED_WITH_B_QUEUED);
    expect(run([userResume, playing("a"), ended("a")], state).actions).toEqual([
      resume,
      play("b"),
    ]);
  });

  it("pause with nothing playing blocks triggers until resume", () => {
    const held = run([userPause, ...arrive(A)]);
    expect(held.actions).toEqual([]);
    expect(held.state.userPaused).toBe(true);
    expect(held.state.pendingId).toBe("a");

    const resumed = run([userResume], held.state);
    expect(resumed.actions).toEqual([play("a")]);
    expect(resumed.state.userPaused).toBe(false);
  });

  it("a manual pause outlives the audio that was paused", () => {
    const { state, actions } = run([...PAUSED_WITH_B_QUEUED, failed("a")]);
    expect(actions).toEqual([play("a"), pause]);
    expect(state.pendingId).toBe("b");
  });

  it("pausing shows as paused before the element confirms it", () => {
    const { state } = run([...PLAYING_A, userPause]);
    expect(state.audio).toEqual({ status: "paused", pointId: "a" });
  });

  it("pausing a requested play can be resumed", () => {
    const afterPause = run([...arrive(A), userPause]);
    expect(afterPause.state.audio).toEqual({ status: "paused", pointId: "a" });
    expect(afterPause.actions).toEqual([play("a"), pause]);
    expect(run([userResume], afterPause.state).actions).toEqual([resume]);
  });

  it.each<{ name: string; before: EngineEvent[] }>([
    { name: "idle", before: [] },
    { name: "blocked", before: [...arrive(A), blocked("a")] },
    { name: "failed", before: [...arrive(A), failed("a")] },
  ])("pausing while $name only holds the triggers", ({ before }) => {
    const { state } = run(before);
    expect(step(state, userPause)).toEqual({ state: { ...state, userPaused: true }, actions: [] });
  });

  it("pausing right after resuming pauses again", () => {
    const { state, actions } = run([...PLAYING_A, userPause, paused("a"), userResume, userPause]);
    expect(actions).toEqual([play("a"), pause, resume, pause]);

    const settled = run([playing("a"), paused("a")], state);
    expect(settled.actions).toEqual([]);
    expect(settled.state.audio).toEqual({ status: "paused", pointId: "a" });
    expect(settled.state.userPaused).toBe(true);
  });

  it("pausing an externally paused audio holds the triggers and keeps it paused", () => {
    const { state } = run([...PLAYING_A, paused("a")]);
    expect(step(state, userPause)).toEqual({
      state: { ...state, userPaused: true },
      actions: [pause],
    });
  });

  it("resume after an external pause", () => {
    const { state, actions } = run([...EXTERNAL_PAUSE_WITH_B_QUEUED, userResume]);
    expect(actions).toEqual([play("a"), resume]);
    expect(state.pendingId).toBe("b");
  });

  it("only the element confirms that a resumed audio is playing", () => {
    const resumed = run([...PLAYING_A, userPause, userResume]);
    expect(isPlaying(resumed.state)).toBe(false);
    expect(isPlaying(run([playing("a")], resumed.state).state)).toBe(true);
  });
});

describe("control from outside the app", () => {
  const PAUSED_BY_HAND = [...PLAYING_A, userPause, paused("a")];

  it("resuming from outside lifts a manual pause and plays pending", () => {
    const resumed = run([...PAUSED_BY_HAND, playing("a")]);
    expect(isPlaying(resumed.state)).toBe(true);
    expect(resumed.state.userPaused).toBe(false);

    const { actions } = run([...arrive(B), ended("a")], resumed.state);
    expect(actions).toEqual([play("b")]);
  });

  it("resuming from outside lifts a manual pause over an already paused audio", () => {
    const { state, actions } = run([
      ...PLAYING_A,
      paused("a"),
      userPause,
      playing("a"),
      ...arrive(B),
      ended("a"),
    ]);
    expect(state.userPaused).toBe(false);
    expect(actions).toEqual([play("a"), pause, play("b")]);
  });

  it("resuming from outside lifts a pause made before the audio started", () => {
    const { state } = run([...arrive(A), userPause, paused("a"), playing("a")]);
    expect(state.userPaused).toBe(false);
  });

  it.each<{ name: string; before: EngineEvent[] }>([
    { name: "while playing", before: PLAYING_A },
    { name: "while requested", before: arrive(A) },
    { name: "right after resuming", before: [...PAUSED_BY_HAND, userResume] },
    {
      name: "after resuming an external pause",
      before: [...PLAYING_A, paused("a"), userResume],
    },
    {
      name: "after resuming, with the first pause confirmed late",
      before: [...PLAYING_A, userPause, userResume, paused("a")],
    },
    {
      name: "after resuming, with the first pause still unconfirmed",
      before: [...PLAYING_A, userPause, userResume],
    },
  ])("a playing event in flight does not lift a pause made $name", ({ before }) => {
    const { state } = run([...before, userPause, playing("a")]);
    expect(state.userPaused).toBe(true);

    const settled = run([paused("a"), ...arrive(B)], state);
    expect(settled.actions).toEqual([]);
    expect(settled.state.audio).toEqual({ status: "paused", pointId: "a" });
    expect(settled.state.userPaused).toBe(true);
  });

  it("each pause made in a row waits for its own confirmation", () => {
    const { state } = run([
      ...PLAYING_A,
      userPause,
      userResume,
      userPause,
      paused("a"),
      playing("a"),
    ]);
    expect(state.userPaused).toBe(true);
    expect(run([paused("a"), playing("a")], state).state.userPaused).toBe(false);
  });

  it("pausing again after a resume waits for both confirmations", () => {
    const { state } = run([
      ...PLAYING_A,
      userPause,
      userResume,
      playing("a"),
      userPause,
      paused("a"),
      playing("a"),
    ]);
    expect(state.userPaused).toBe(true);
  });

  it("resuming from outside lifts a manual pause made after the system cut a resume", () => {
    const { state } = run([
      ...PAUSED_BY_HAND,
      userResume,
      paused("a"),
      userPause,
      playing("a"),
    ]);
    expect(state.userPaused).toBe(false);
  });

  it("pausing twice after a resume waits for a single confirmation", () => {
    const { state } = run([
      userPlay("a"),
      playing("a"),
      userPause,
      paused("a"),
      userResume,
      playing("a"),
      userPause,
      paused("a"),
      userPause,
      playing("a"),
    ]);
    expect(state.userPaused).toBe(false);
  });

  it("pausing twice around a playing event in flight waits for a single confirmation", () => {
    const { state } = run([
      ...PLAYING_A,
      userPause,
      playing("a"),
      userPause,
      paused("a"),
      playing("a"),
    ]);
    expect(state.userPaused).toBe(false);
  });

  it("unconfirmed pauses do not carry over to the next audio", () => {
    const { state } = run([
      ...PLAYING_A,
      userPause,
      userResume,
      userPause,
      userPlay("b"),
      playing("b"),
      userPause,
      paused("b"),
      playing("b"),
    ]);
    expect(state.userPaused).toBe(false);
  });

  it("resume works after a system pause while loading", () => {
    const { state, actions } = run([...arrive(A), paused("a"), userResume]);
    expect(actions).toEqual([play("a"), resume]);
    expect(state.audio).toEqual({ status: "requested", pointId: "a" });
  });
});

describe("selectors", () => {
  it("currentPointId is null when idle and the point id otherwise", () => {
    expect(currentPointId(createEngine([A]))).toBeNull();
    expect(currentPointId(run(arrive(A)).state)).toBe("a");
    expect(currentPointId(run([...arrive(A), failed("a")]).state)).toBe("a");
  });
});

describe("step immutability", () => {
  const deepFreeze = <T>(value: T): T => {
    if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
      Object.freeze(value);
      Object.values(value).forEach(deepFreeze);
    }
    return value;
  };

  it("step does not mutate", () => {
    const events = [
      ...PAUSED_WITH_B_QUEUED,
      userResume,
      playing("a"),
      ended("a"),
      blocked("b"),
      userPlay("c"),
      failed("c"),
    ];

    let state = deepFreeze(createEngine([A, B, C]));
    for (const event of events) {
      const before = structuredClone(state);
      const result = step(state, deepFreeze(event));
      expect(state).toEqual(before);
      state = deepFreeze(result.state);
    }
    expect(state.triggeredIds).toEqual(["a", "b", "c"]);
  });
});

describe("resumed engine", () => {
  const resumed = createEngine([A, B, C], ["a"]);

  it("a point already heard does not trigger on arrival, and the next one does", () => {
    expect(run([...arrive(A), ...arrive(B)], resumed).actions).toEqual([play("b")]);
  });

  it("a point already heard can be repeated by hand", () => {
    expect(run([userPlay("a")], resumed).actions).toEqual([play("a")]);
  });

  it("starts with nothing triggered by default", () => {
    expect(createEngine([A]).triggeredIds).toEqual([]);
  });
});

describe("public API", () => {
  it("exposes the engine and the geofence constants", () => {
    expect(publicApi).toMatchObject({
      createEngine,
      step,
      isPlaying,
      currentPointId,
      MAX_ACCURACY_M: 50,
      REQUIRED_CONSECUTIVE_FIXES: 2,
    });
  });
});
