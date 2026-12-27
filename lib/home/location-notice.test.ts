import { describe, expect, it } from "vitest";
import { locationNotice } from "./location-notice";

describe("locationNotice", () => {
  it("says nothing before asking", () => {
    expect(locationNotice("idle", 0)).toBeNull();
  });

  it("while it looks for the position, says that it stays in the phone", () => {
    expect(locationNotice("locating", 0)).toBe(
      "Buscando tu ubicación... Se usa solo en este dispositivo: no se guarda ni se envía.",
    );
  });

  it.each([
    [1, "Hay 1 recorrido a menos de 150 km."],
    [3, "Hay 3 recorridos a menos de 150 km."],
  ])("counts the %d nearby", (count, notice) => {
    expect(locationNotice("located", count)).toBe(notice);
  });

  it("says when there are none nearby", () => {
    expect(locationNotice("located", 0)).toContain("No hay recorridos a menos de 150 km");
  });

  it.each([
    ["denied", "permiso"],
    ["unavailable", "No pudimos"],
    ["timeout", "No pudimos"],
    ["unsupported", "No pudimos"],
  ] as const)("%s says that the list by city stays", (error, reason) => {
    const notice = locationNotice(error, 0);
    expect(notice).toContain(reason);
    expect(notice).toContain("por ciudad");
  });
});
