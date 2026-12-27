import { vi } from "vitest";

export class FakeAudio extends EventTarget {
  assignedSrcs: string[] = [];
  currentTime = 0;
  duration = NaN;
  ended = false;
  paused = true;
  pause = vi.fn();
  play = vi.fn(async (): Promise<void> => {});

  get src() {
    return this.assignedSrcs.at(-1) ?? "";
  }

  set src(value: string) {
    this.assignedSrcs.push(value);
    this.currentTime = 0;
    this.duration = NaN;
  }
}
