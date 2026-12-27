import { describe, expect, it } from "vitest";
import type { EngineEvent, EnginePoint, PointId } from "../tour-engine";
import { announcement, headline, panelText } from "./headline";
import { createTourSession } from "./session";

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

const fail = (pointId: PointId): EngineEvent[] => [
  play(pointId),
  { type: "audio-failed", pointId },
];

const silentPlayer = {
  unlock: async () => true,
  play: () => {},
  pause: () => {},
  resume: () => {},
  dispose: () => {},
};

const tourWith = (points: EnginePoint[], events: EngineEvent[]) => {
  const session = createTourSession({ points, srcFor: (id) => id, createPlayer: () => silentPlayer });
  events.forEach(session.dispatch);
  return { state: session.getState(), outcomes: session.getOutcomes() };
};

const titleOf = (id: PointId) => `Punto ${id}`;

const headlineAfter = (...events: EngineEvent[]) => {
  const { state, outcomes } = tourWith([A, B, C], events);
  return headline(state, outcomes);
};
const announcementAfter = (...events: EngineEvent[]) => {
  const { state, outcomes } = tourWith([A, B, C], events);
  return announcement(state, outcomes, titleOf);
};

describe("headline", () => {
  it("starts with the first point as the next one", () => {
    expect(headlineAfter()).toEqual({ label: "Próximo punto", pointId: "a" });
  });

  it.each([
    ["Cargando...", [play("b")]],
    ["Sonando", [play("b"), playing("b")]],
    ["En pausa", [play("b"), playing("b"), PAUSE]],
    ["El navegador frenó el audio", [play("b"), { type: "audio-blocked", pointId: "b" }]],
    ["No se pudo cargar el audio", [play("b"), { type: "audio-failed", pointId: "b" }]],
  ] satisfies [string, EngineEvent[]][])("shows the current point: %s", (label, events) => {
    expect(headlineAfter(...events)).toEqual({ label, pointId: "b" });
  });

  it("keeps the current point while another one is pending", () => {
    const events = [play("a"), playing("a"), ...arriveAt(B)];
    expect(tourWith([A, B, C], events).state.pendingId).toBe("b");
    expect(headlineAfter(...events)).toEqual({ label: "Sonando", pointId: "a" });
  });

  it("shows the point reached while the tour is paused", () => {
    expect(headlineAfter(PAUSE, ...arriveAt(B))).toEqual({
      label: "Llegaste a",
      pointId: "b",
    });
  });

  it("goes on from the furthest point heard, not back to a skipped one", () => {
    expect(headlineAfter(...hear("b"))?.pointId).toBe("c");
  });

  it("comes back to the skipped points at the end", () => {
    expect(headlineAfter(...hear("b"), ...hear("c"))?.pointId).toBe("a");
  });

  it("does not go back after repeating an earlier point", () => {
    expect(headlineAfter(...hear("a"), ...hear("b"), ...hear("a"))?.pointId).toBe("c");
  });

  it("does not take a failed point as heard", () => {
    expect(headlineAfter(...fail("c"), ...hear("a"))?.pointId).toBe("b");
    expect(headlineAfter(...hear("a"), ...fail("b"), ...hear("c"))).toEqual({
      label: "Próximo punto",
      pointId: "b",
    });
  });

  it("does not go back to a point that sounded and failed when repeated", () => {
    expect(headlineAfter(...hear("a"), ...hear("b"), ...fail("b"), ...hear("a"))?.pointId).toBe("c");
  });

  it("says when every point was heard", () => {
    expect(headlineAfter(...hear("a"), ...hear("b"), ...hear("c"))).toEqual({
      label: "Ya pasaste por todos los puntos",
      pointId: null,
    });
  });

  it("has nothing to say without points", () => {
    expect(headline(tourWith([], []).state, {})).toBeNull();
  });
});

describe("panelText", () => {
  const textAfter = (events: EngineEvent[], ...walkingTexts: (string | null)[]) => {
    const { state, outcomes } = tourWith([A, B, C], events);
    return panelText(state, headline(state, outcomes)!.label, walkingTexts);
  };

  it("puts what is known of the walk in one line, and the label is only spoken", () => {
    expect(textAfter([], "1,3 km", "Suena al llegar")).toEqual({
      detail: "1,3 km · Suena al llegar",
      spokenLabel: "Próximo punto",
    });
    expect(textAfter([], "1,3 km aprox.", null).detail).toBe("1,3 km aprox.");
  });

  it("is never empty, so the panel keeps its height, and says the label once", () => {
    expect(textAfter([], null, null)).toEqual({ detail: "Próximo punto", spokenLabel: null });
  });

  it("says what happens with the audio", () => {
    expect(textAfter([play("a"), playing("a")], null, null)).toEqual({
      detail: "Sonando",
      spokenLabel: null,
    });
  });

  it("goes after the title, so the arrival is a whole sentence", () => {
    expect(textAfter([PAUSE, ...arriveAt(B)], null, null)).toEqual({
      detail: "Ya llegaste",
      spokenLabel: null,
    });
  });
});

describe("announcement", () => {
  it("names the point and what happens with it", () => {
    expect(announcementAfter(play("a"), playing("a"))).toBe("Sonando: Punto a");
    expect(announcementAfter(...hear("a"))).toBe("Próximo punto: Punto b");
  });

  it("stays quiet while loading, because the result comes next", () => {
    expect(announcementAfter(play("a"))).toBe("");
  });

  it("stays quiet on a manual pause, which already has its own notice", () => {
    expect(announcementAfter(play("a"), playing("a"), PAUSE)).toBe("");
  });

  it("tells about a pause the person did not ask for", () => {
    expect(
      announcementAfter(play("a"), playing("a"), { type: "audio-paused", pointId: "a" }),
    ).toBe("En pausa: Punto a");
  });

  it("does not change with the position while audio plays or the tour is paused", () => {
    for (const before of [[play("a"), playing("a")], [PAUSE]]) {
      const arrived = [...before, ...arriveAt(B)];
      expect(tourWith([A, B, C], arrived).state.pendingId).toBe("b");
      expect(announcementAfter(...arrived)).toBe(announcementAfter(...before));
    }
  });

  it("says when every point was played", () => {
    expect(announcementAfter(...hear("a"), ...hear("b"), ...hear("c"))).toBe("Ya pasaste por todos los puntos");
  });

  it("is empty without points", () => {
    expect(announcement(tourWith([], []).state, {}, titleOf)).toBe("");
  });
});
