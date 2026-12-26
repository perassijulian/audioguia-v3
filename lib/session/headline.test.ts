import { describe, expect, it } from "vitest";
import { createEngine, step } from "../tour-engine";
import type { EngineEvent, EnginePoint, EngineState, PointId } from "../tour-engine";
import { announcement, headline } from "./headline";

const A: EnginePoint = { id: "a", lat: -54.8075, lng: -68.304, radiusM: 35 };
const B: EnginePoint = { id: "b", lat: -54.8075, lng: -68.306, radiusM: 35 };
const C: EnginePoint = { id: "c", lat: -54.8075, lng: -68.308, radiusM: 35 };

const at = ({ lat, lng }: EnginePoint): EngineEvent => ({
  type: "position",
  fix: { lat, lng, accuracyM: 5, timestampMs: 0 },
});
const arriveAt = (point: EnginePoint): EngineEvent[] => [at(point), at(point)];
const play = (pointId: PointId): EngineEvent => ({ type: "user-play", pointId });
const playing = (pointId: PointId): EngineEvent => ({ type: "audio-playing", pointId });
const ended = (pointId: PointId): EngineEvent => ({ type: "audio-ended", pointId });
const hear = (pointId: PointId): EngineEvent[] => [play(pointId), playing(pointId), ended(pointId)];
const PAUSE: EngineEvent = { type: "user-pause" };

const after = (...events: EngineEvent[]): EngineState =>
  events.reduce((state, event) => step(state, event).state, createEngine([A, B, C]));

const titleOf = (id: PointId) => `Punto ${id}`;

describe("headline", () => {
  it("starts with the first point as the next one", () => {
    expect(headline(after())).toEqual({ label: "Próximo punto", pointId: "a" });
  });

  it.each([
    ["Cargando...", [play("b")]],
    ["Sonando", [play("b"), playing("b")]],
    ["En pausa", [play("b"), playing("b"), PAUSE]],
    ["El navegador frenó el audio", [play("b"), { type: "audio-blocked", pointId: "b" }]],
    ["No se pudo cargar el audio", [play("b"), { type: "audio-failed", pointId: "b" }]],
  ] satisfies [string, EngineEvent[]][])("shows the current point: %s", (label, events) => {
    expect(headline(after(...events))).toEqual({ label, pointId: "b" });
  });

  it("keeps the current point while another one is pending", () => {
    const state = after(play("a"), playing("a"), ...arriveAt(B));
    expect(state.pendingId).toBe("b");
    expect(headline(state)).toEqual({ label: "Sonando", pointId: "a" });
  });

  it("shows the point reached while the tour is paused", () => {
    expect(headline(after(PAUSE, ...arriveAt(B)))).toEqual({
      label: "Llegaste a",
      pointId: "b",
    });
  });

  it("goes on from the last point played, not back to a skipped one", () => {
    expect(headline(after(...hear("b")))?.pointId).toBe("c");
  });

  it("comes back to the skipped points at the end", () => {
    expect(headline(after(...hear("b"), ...hear("c")))?.pointId).toBe("a");
  });

  it("says when every point was played", () => {
    expect(headline(after(...hear("a"), ...hear("b"), ...hear("c")))).toEqual({
      label: "Ya pasaste por todos los puntos",
      pointId: null,
    });
  });

  it("has nothing to say without points", () => {
    expect(headline(createEngine([]))).toBeNull();
  });
});

describe("announcement", () => {
  it("names the point and what happens with it", () => {
    expect(announcement(after(play("a"), playing("a")), titleOf)).toBe("Sonando: Punto a");
    expect(announcement(after(...hear("a")), titleOf)).toBe("Próximo punto: Punto b");
  });

  it("stays quiet while loading, because the result comes next", () => {
    expect(announcement(after(play("a")), titleOf)).toBe("");
  });

  it("stays quiet on a manual pause, which already has its own notice", () => {
    expect(announcement(after(play("a"), playing("a"), PAUSE), titleOf)).toBe("");
  });

  it("tells about a pause the person did not ask for", () => {
    const state = after(play("a"), playing("a"), { type: "audio-paused", pointId: "a" });
    expect(announcement(state, titleOf)).toBe("En pausa: Punto a");
  });

  it("does not change with the position while audio plays or the tour is paused", () => {
    for (const before of [[play("a"), playing("a")], [PAUSE]]) {
      const quiet = announcement(after(...before), titleOf);
      const arrived = after(...before, ...arriveAt(B));
      expect(arrived.pendingId).toBe("b");
      expect(announcement(arrived, titleOf)).toBe(quiet);
    }
  });

  it("says when every point was played", () => {
    const state = after(...hear("a"), ...hear("b"), ...hear("c"));
    expect(announcement(state, titleOf)).toBe("Ya pasaste por todos los puntos");
  });

  it("is empty without points", () => {
    expect(announcement(createEngine([]), titleOf)).toBe("");
  });
});
