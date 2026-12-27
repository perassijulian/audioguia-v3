import { describe, expect, it } from "vitest";
import { createEngine, step } from "../tour-engine";
import type { EngineEvent, EnginePoint, EngineState } from "../tour-engine";
import { pauseNotice } from "./pause-notice";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };

const ARRIVAL: EngineEvent = {
  type: "position",
  fix: { lat: A.lat, lng: A.lng, accuracyM: 5, timestampMs: 0 },
};
const PAUSE: EngineEvent = { type: "user-pause" };
const RESUME: EngineEvent = { type: "user-resume" };
const PLAY_A: EngineEvent = { type: "user-play", pointId: "a" };
const A_IS_PLAYING: EngineEvent = { type: "audio-playing", pointId: "a" };

const after = (...events: EngineEvent[]): EngineState =>
  events.reduce((state, event) => step(state, event).state, createEngine([A]));

describe("pauseNotice", () => {
  it("says nothing while the tour is running", () => {
    expect(pauseNotice(after())).toBeNull();
    expect(pauseNotice(after(PLAY_A, A_IS_PLAYING))).toBeNull();
  });

  // The compact panel shows that button only with its icon.
  it("says the tour is paused and how to go on, without the text of the button", () => {
    const notice = pauseNotice(after(PAUSE));
    expect(notice).toContain("en pausa");
    expect(notice).toContain("tocá el botón de reproducir");
    expect(notice).not.toContain("Seguir");
  });

  it("stays when the person reaches a point", () => {
    const state = after(PAUSE, ARRIVAL, ARRIVAL);
    expect(state.pendingId).toBe("a");
    expect(pauseNotice(state)).not.toBeNull();
  });

  it("shows when an audio was playing", () => {
    expect(pauseNotice(after(PLAY_A, A_IS_PLAYING, PAUSE))).not.toBeNull();
  });

  it("does not show when the audio was paused by something else", () => {
    const state = after(PLAY_A, A_IS_PLAYING, { type: "audio-paused", pointId: "a" });
    expect(state.audio.status).toBe("paused");
    expect(pauseNotice(state)).toBeNull();
  });

  it("goes away on resume", () => {
    expect(pauseNotice(after(PAUSE, RESUME))).toBeNull();
  });

  it("goes away when a point is played by hand", () => {
    expect(pauseNotice(after(PAUSE, PLAY_A))).toBeNull();
  });
});
