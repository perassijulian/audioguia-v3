import { describe, expect, it } from "vitest";
import { startOffer } from "./start-offer";

describe("startOffer", () => {
  it("without progress only offers to start", () => {
    expect(startOffer(0, 3)).toEqual({ note: null, actions: ["start"] });
  });

  it("with some points heard, continuing comes first", () => {
    const { note, actions } = startOffer(2, 3);
    expect(actions).toEqual(["continue", "restart"]);
    expect(note).toContain("Escuchaste 2 de 3 puntos.");
  });

  it("with every point heard, starting over comes first and the note says none plays alone", () => {
    const { note, actions } = startOffer(3, 3);
    expect(actions).toEqual(["restart", "continue"]);
    expect(note).toContain("Escuchaste 3 de 3 puntos.");
    expect(note).toContain("ninguno suena solo");
  });
});
