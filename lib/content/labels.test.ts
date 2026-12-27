import { describe, expect, it } from "vitest";
import {
  aiNotice,
  audioDurationLabel,
  distanceNotice,
  formatDistance,
  formatDuration,
  formatPointCount,
  testimonyNotice,
  tourFacts,
} from "./labels";

describe("formatDistance", () => {
  it.each([
    [0, "0 m"],
    [257, "260 m"],
    [994, "990 m"],
    [996, "1 km"],
    [1340, "1,3 km"],
    [12_000, "12 km"],
  ])("writes %d m as %s", (meters, label) => {
    expect(formatDistance(meters)).toBe(label);
  });
});

describe("formatDuration", () => {
  it.each([
    [0, "0 min"],
    [1, "1 min"],
    [265, "5 min"],
    [3600, "1 h"],
    [3601, "1 h 1 min"],
    [7199, "2 h"],
  ])("writes %d s as %s", (seconds, label) => {
    expect(formatDuration(seconds)).toBe(label);
  });
});

describe("formatPointCount", () => {
  it.each([
    [1, "1 punto"],
    [3, "3 puntos"],
  ])("writes %d as %s", (count, label) => {
    expect(formatPointCount(count)).toBe(label);
  });
});

const audioWith = (voice: string, durationS = 20) => ({
  file: "audio/x/01-uno.00000000.mp3",
  hash: "00000000",
  fileHash: "00000000",
  durationS,
  voice,
  model: "m",
  settings: {},
});

const points = [
  { lat: -54.8075, lng: -68.304 },
  { lat: -54.8075, lng: -68.306 },
];
const route = { points, walkways: [], legs: [{ distanceM: 1500, path: [] }] };

describe("tourFacts", () => {
  it("joins the points, the distance and the duration in one line", () => {
    const audio = { "01-uno": audioWith("una-voz", 60) };
    expect(tourFacts({ points, audio, walkways: [], route: null })).toBe("2 puntos · 130 m · 3 min");
    expect(tourFacts({ points, audio, walkways: [], route })).toBe("2 puntos · 1,5 km · 21 min");
  });
});

describe("distanceNotice", () => {
  it("says how the distance was measured", () => {
    expect(distanceNotice({ points, walkways: [], route })).toContain("sobre el camino a pie");
    expect(distanceNotice({ points, walkways: [], route: null })).toContain("en línea recta");
    expect(distanceNotice({ points: [...points].reverse(), walkways: [], route })).toContain("en línea recta");
  });
});

describe("audioDurationLabel", () => {
  const audio = { "01-uno": audioWith("una-voz", 95) };

  it("says how long the audio of a point is", () => {
    expect(audioDurationLabel(audio, "01-uno")).toBe("Audio de 2 min");
  });

  it("says nothing for a point without audio", () => {
    expect(audioDurationLabel(audio, "02-dos")).toBeNull();
  });
});

describe("testimonyNotice", () => {
  it.each([
    ["2026-08", "Relato oral: una vecina del centro, agosto de 2026"],
    ["2026-01", "Relato oral: una vecina del centro, enero de 2026"],
    ["2019", "Relato oral: una vecina del centro, 2019"],
  ])("says who told it and when, for %s", (heardOn, notice) => {
    expect(testimonyNotice({ teller: "una vecina del centro", heardOn })).toBe(notice);
  });
});

describe("aiNotice", () => {
  it("says that script and voice are made with AI", () => {
    expect(aiNotice({ "01-uno": audioWith("una-voz") })).toBe(
      "El guion y la voz de este recorrido están hechos con inteligencia artificial.",
    );
  });

  it.each(["test-tone", "fake"])("does not claim a voice when the audio is only %s", (voice) => {
    const notice = aiNotice({ "01-uno": audioWith(voice) });
    expect(notice).toContain("tonos de prueba");
    expect(notice).not.toContain("voz de este recorrido");
  });

  it("claims the voice as soon as one point has it", () => {
    const audio = { "01-uno": audioWith("test-tone"), "02-dos": audioWith("una-voz") };
    expect(aiNotice(audio)).toContain("la voz de este recorrido");
  });
});
