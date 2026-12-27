import { describe, expect, it } from "vitest";
import { createEngine } from "../tour-engine";
import type { AudioStatus, EnginePoint, EngineState } from "../tour-engine";
import { pointDetail, pointStage, pointStatus } from "./point-status";

const POINTS: EnginePoint[] = ["a", "b"].map((id) => ({ id, lat: 0, lng: 0, radiusM: 35 }));

const stateWith = (audio: AudioStatus, pendingId: string | null = null): EngineState => ({
  ...createEngine(POINTS),
  audio,
  pendingId,
});

describe("pointStatus", () => {
  it("nothing to say about a point that was not reached", () => {
    expect(pointStatus(stateWith({ status: "idle" }), {}, "a")).toBeNull();
  });

  it("playing", () => {
    const state = stateWith({ status: "playing", pointId: "a" });
    expect(pointStatus(state, { a: "heard" }, "a")).toBe("Sonando");
  });

  it("paused", () => {
    const state = stateWith({ status: "paused", pointId: "a" });
    expect(pointStatus(state, { a: "heard" }, "a")).toBe("En pausa");
  });

  it("loading, also when it was heard before", () => {
    const state = stateWith({ status: "requested", pointId: "a" });
    expect(pointStatus(state, {}, "a")).toBe("Cargando...");
    expect(pointStatus(state, { a: "heard" }, "a")).toBe("Cargando...");
  });

  it("pending", () => {
    const state = stateWith({ status: "playing", pointId: "a" }, "b");
    expect(pointStatus(state, { a: "heard" }, "b")).toBe("Pendiente");
  });

  it("heard", () => {
    expect(pointStatus(stateWith({ status: "idle" }), { a: "heard" }, "a")).toBe("Ya sonó");
  });

  it("failed while another point plays", () => {
    const state = stateWith({ status: "playing", pointId: "b" });
    expect(pointStatus(state, { a: "failed", b: "heard" }, "a")).toBe("No se pudo reproducir");
    expect(pointStatus(state, { a: "failed", b: "heard" }, "b")).toBe("Sonando");
  });

  it("a retry is loading, like the headline says", () => {
    const state = stateWith({ status: "requested", pointId: "a" });
    expect(pointStatus(state, { a: "failed" }, "a")).toBe("Cargando...");
    expect(pointStatus(state, { b: "failed" }, "b")).toBe("No se pudo reproducir");
  });

  it("a point that sounded before and failed now says it failed", () => {
    const state = stateWith({ status: "idle" });
    expect(pointStatus(state, { a: "heard-and-failed" }, "a")).toBe("No se pudo reproducir");
  });

  it("a retry paused before it sounds is still failed", () => {
    const state = stateWith({ status: "paused", pointId: "a" });
    expect(pointStatus(state, { a: "failed" }, "a")).toBe("No se pudo reproducir");
  });
});

describe("pointDetail", () => {
  it("the length of the audio, after what happens with it", () => {
    expect(pointDetail(null, 74.76)).toBe("1:14");
    expect(pointDetail("Sonando", 74.76)).toBe("Sonando · 1:14");
  });

  it("a point without audio", () => {
    expect(pointDetail(null, null)).toBe("Sin audio");
  });
});

describe("pointStage", () => {
  it("pending until it is heard", () => {
    expect(pointStage("b", "a", [])).toBe("pending");
    expect(pointStage("a", null, [])).toBe("pending");
  });

  it("heard", () => {
    expect(pointStage("a", "b", ["a"])).toBe("heard");
  });

  it("current, also when it was heard before", () => {
    expect(pointStage("a", "a", [])).toBe("current");
    expect(pointStage("a", "a", ["a"])).toBe("current");
  });
});
