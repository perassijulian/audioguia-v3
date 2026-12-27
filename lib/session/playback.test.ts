import { describe, expect, it } from "vitest";
import { createEngine, step } from "../tour-engine";
import type { EngineEvent, EnginePoint, EngineState } from "../tour-engine";
import {
  areClearAsIcons,
  formatTime,
  isStarting,
  mainControl,
  panelControls,
  pointControl,
} from "./playback";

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

describe("panelControls", () => {
  const labels = (events: EngineEvent[], shownId: string | null = "a") =>
    panelControls(after(...events), shownId).map(({ label }) => label);

  it("walking, offers to play the next point", () => {
    expect(panelControls(after(), "a")).toEqual([{ label: "Escuchar ahora", event: PLAY }]);
  });

  it("walking with the tour paused, going on comes first", () => {
    expect(labels([PAUSE])).toEqual(["Seguir", "Escuchar ahora"]);
  });

  it("has nothing to offer when every point was heard", () => {
    expect(labels([], null)).toEqual([]);
    expect(labels([PAUSE], null)).toEqual(["Seguir"]);
  });

  it.each([
    ["Pausar", [PLAY]],
    ["Pausar", [PLAY, PLAYING]],
    ["Seguir", [PLAY, PLAYING, PAUSE, PAUSED]],
  ])("with an audio, only %s", (label, events) => {
    expect(labels(events)).toEqual([label]);
  });

  it.each([
    ["Tocá para escuchar", { type: "audio-blocked", pointId: "a" }],
    ["Reintentar", FAILED],
  ] satisfies [string, EngineEvent][])("without sound, only %s", (label, event) => {
    expect(panelControls(after(PLAY, event), "a")).toEqual([{ label, event: PLAY }]);
  });

  it("keeps Seguir in sight when the audio failed with the tour paused", () => {
    expect(labels([PLAY, PAUSE, FAILED])).toEqual(["Reintentar", "Seguir"]);
  });
});

describe("areClearAsIcons", () => {
  const areClear = (events: EngineEvent[], shownId: string | null = "a") => {
    const state = after(...events);
    return areClearAsIcons(state, panelControls(state, shownId));
  };

  it("the ones of a walk where everything goes well", () => {
    expect(areClear([])).toBe(true);
    expect(areClear([PLAY, PLAYING])).toBe(true);
    expect(areClear([PLAY, PLAYING, PAUSE, PAUSED])).toBe(true);
    expect(areClear([], null)).toBe(true);
  });

  it("not the ones that solve a problem", () => {
    expect(areClear([PLAY, { type: "audio-blocked", pointId: "a" }])).toBe(false);
    expect(areClear([PLAY, FAILED])).toBe(false);
  });

  it("not two that would have the same icon", () => {
    expect(areClear([PAUSE])).toBe(false);
  });

  it("not the one that goes on with the tour when there is no audio to play", () => {
    expect(areClear([PAUSE], null)).toBe(false);
  });
});

describe("pointControl", () => {
  const listen = { label: "Escuchar", event: PLAY };

  it.each([
    ["nothing sounds", []],
    ["its audio ended", [PLAY, PLAYING, ENDED]],
    ["its audio failed", [PLAY, FAILED]],
    ["the browser stopped it", [PLAY, { type: "audio-blocked", pointId: "a" }]],
  ] satisfies [string, EngineEvent[]][])("plays the point when %s", (_, events) => {
    expect(pointControl(after(...events), "a")).toEqual(listen);
  });

  it("the point that sounds stops and goes on, like in the panel", () => {
    expect(pointControl(after(PLAY, PLAYING), "a")).toEqual({ label: "Pausar", event: PAUSE });
    expect(pointControl(after(PLAY, PLAYING, PAUSE, PAUSED), "a")).toEqual({
      label: "Seguir",
      event: RESUME,
    });
  });

  it("the other points can be played while one sounds", () => {
    expect(pointControl(after(PLAY, PLAYING), "b")).toEqual({
      label: "Escuchar",
      event: { type: "user-play", pointId: "b" },
    });
  });
});

describe("formatTime", () => {
  it.each([
    [0, "0:00"],
    [9.99, "0:09"],
    [65, "1:05"],
    [600, "10:00"],
    [3675, "61:15"],
  ])("%s seconds", (seconds, text) => {
    expect(formatTime(seconds)).toBe(text);
  });

  it("an unknown time", () => {
    expect(formatTime(null)).toBe("--:--");
  });
});
