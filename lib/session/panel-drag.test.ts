import { describe, expect, it } from "vitest";
import { isOpenAfterDrag } from "./panel-drag";

describe("isOpenAfterDrag", () => {
  it.each([
    ["up opens it", false, 60, true],
    ["down closes it", true, -60, false],
    ["up leaves it open", true, 60, true],
    ["down leaves it closed", false, -60, false],
    ["a short move changes nothing when closed", false, 20, false],
    ["a short move changes nothing when open", true, -20, true],
  ])("%s", (_, wasOpen, movedUpPx, expected) => {
    expect(isOpenAfterDrag(wasOpen, movedUpPx)).toBe(expected);
  });
});
