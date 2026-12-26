import { describe, expect, it, vi } from "vitest";
import { watchPosition } from "./geolocation";

function fakeGeolocation() {
  const watch = vi.fn<Geolocation["watchPosition"]>(() => 7);
  const clearWatch = vi.fn<Geolocation["clearWatch"]>();
  const geo = { watchPosition: watch, clearWatch } as unknown as Geolocation;
  return { geo, watch, clearWatch };
}

describe("watchPosition", () => {
  it("maps a position to PositionFix", () => {
    const { geo, watch } = fakeGeolocation();
    const onFix = vi.fn();
    watchPosition(onFix, vi.fn(), geo);
    const [onPosition] = watch.mock.calls[0];
    onPosition({
      coords: { latitude: -54.8, longitude: -68.3, accuracy: 12 },
      timestamp: 5,
    } as GeolocationPosition);
    expect(onFix.mock.calls).toEqual([
      [{ lat: -54.8, lng: -68.3, accuracyM: 12, timestampMs: 5 }],
    ]);
  });

  it("maps error codes", () => {
    const { geo, watch } = fakeGeolocation();
    const onError = vi.fn();
    watchPosition(vi.fn(), onError, geo);
    const onPositionError = watch.mock.calls[0][1];
    for (const code of [1, 2, 3]) {
      onPositionError?.({ code } as GeolocationPositionError);
    }
    expect(onError.mock.calls).toEqual([["denied"], ["unavailable"], ["timeout"]]);
  });

  it("passes high accuracy options", () => {
    const { geo, watch } = fakeGeolocation();
    watchPosition(vi.fn(), vi.fn(), geo);
    expect(watch.mock.calls[0][2]).toEqual({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 30000,
    });
  });

  it("stop clears the watch", () => {
    const { geo, clearWatch } = fakeGeolocation();
    const stop = watchPosition(vi.fn(), vi.fn(), geo);
    expect(clearWatch).not.toHaveBeenCalled();
    stop();
    expect(clearWatch.mock.calls).toEqual([[7]]);
  });

  it("unsupported", () => {
    const onError = vi.fn();
    const stop = watchPosition(vi.fn(), onError, undefined);
    expect(onError.mock.calls).toEqual([["unsupported"]]);
    expect(stop).not.toThrow();
  });
});
