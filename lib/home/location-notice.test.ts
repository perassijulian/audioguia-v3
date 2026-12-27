import { describe, expect, it } from "vitest";
import { locationNotice } from "./location-notice";

describe("locationNotice", () => {
  it("before asking, says what the position is for and that it stays in the phone", () => {
    const notice = locationNotice("idle", 0);
    expect(notice).toContain("cerca");
    expect(notice).toContain("no se guarda ni se envía");
  });

  it("says that it is looking for the position", () => {
    expect(locationNotice("locating", 0)).toBe("Buscando tu ubicación...");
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
