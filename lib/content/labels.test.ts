import { describe, expect, it } from "vitest";
import { aiNotice, formatDistance, formatDuration, formatPointCount } from "./labels";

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

describe("aiNotice", () => {
  const audioWith = (voice: string) => ({
    file: "audio/x/01-uno.00000000.mp3",
    hash: "00000000",
    fileHash: "00000000",
    durationS: 20,
    voice,
    model: "m",
    settings: {},
  });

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
