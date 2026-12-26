import { describe, expect, it } from "vitest";
import { createEngine, step } from "../tour-engine";
import type { EngineEvent, EnginePoint, EngineState } from "../tour-engine";
import { isStarting, mainControl } from "./playback";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };

const PLAY: EngineEvent = { type: "user-play", pointId: "a" };
const PLAYING: EngineEvent = { type: "audio-playing", pointId: "a" };
const PAUSED: EngineEvent = { type: "audio-paused", pointId: "a" };
const ENDED: EngineEvent = { type: "audio-ended", pointId: "a" };
const FAILED: EngineEvent = { type: "audio-failed", pointId: "a" };
const PAUSE: EngineEvent = { type: "user-pause" };
const RESUME: EngineEvent = { type: "user-resume" };

const after = (...events: EngineEvent[]): EngineState =>
  events.reduce((state, event) => step(state, event).state, createEngine([A]));

describe("mainControl", () => {
  it.each([
    ["nothing has played yet", []],
    ["the audio is loading", [PLAY]],
    ["the audio is playing", [PLAY, PLAYING]],
    ["the audio ended", [PLAY, PLAYING, ENDED]],
    ["the audio failed", [PLAY, FAILED]],
    ["a resume is on its way", [PLAY, PLAYING, PAUSE, PAUSED, RESUME]],
  ])("pauses when %s", (_, events) => {
    expect(mainControl(after(...events))).toEqual({ label: "Pausar", event: PAUSE });
  });

  it.each([
    ["the tour was paused with nothing playing", [PAUSE]],
    ["the person paused the audio", [PLAY, PLAYING, PAUSE]],
    ["the person paused while loading", [PLAY, PAUSE]],
    ["the system paused the audio", [PLAY, PLAYING, PAUSED]],
    ["the system paused again after a resume", [PLAY, PLAYING, PAUSED, RESUME, PLAYING, PAUSED]],
    ["the tour was paused after a failure", [PLAY, FAILED, PAUSE]],
  ])("resumes when %s", (_, events) => {
    expect(mainControl(after(...events))).toEqual({ label: "Seguir", event: RESUME });
  });
});

describe("isStarting", () => {
  it.each([
    ["requested audio", [PLAY], true],
    ["a resume on its way", [PLAY, PLAYING, PAUSED, RESUME], true],
    ["a resume cancelled by hand", [PLAY, PLAYING, PAUSED, RESUME, PAUSE], false],
    ["audio that already sounds", [PLAY, PLAYING, PAUSED, RESUME, PLAYING], false],
    ["nothing requested", [], false],
  ])("%s", (_, events, expected) => {
    expect(isStarting(after(...events))).toBe(expected);
  });
});
