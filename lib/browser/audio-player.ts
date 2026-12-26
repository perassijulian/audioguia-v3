import type { PointId } from "../tour-engine/types";

export type AudioPlayerEvent =
  | { type: "audio-playing"; pointId: PointId }
  | { type: "audio-paused"; pointId: PointId }
  | { type: "audio-ended"; pointId: PointId }
  | { type: "audio-blocked"; pointId: PointId }
  | { type: "audio-failed"; pointId: PointId };

export interface AudioPlayer {
  unlock(): Promise<boolean>;
  play(pointId: PointId, src: string): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

const WAV_HEADER_BASE64 = "UklGRkYDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSID";
const SILENT_SAMPLES_BASE64 = "A".repeat(1072);
const SILENT_WAV = `data:audio/wav;base64,${WAV_HEADER_BASE64}${SILENT_SAMPLES_BASE64}`;

export function createAudioPlayer(
  el: HTMLAudioElement,
  onEvent: (event: AudioPlayerEvent) => void,
): AudioPlayer {
  let currentId: PointId | null = null;

  const emit = (type: AudioPlayerEvent["type"]) => {
    if (currentId !== null) onEvent({ type, pointId: currentId });
  };

  const onPlaying = () => emit("audio-playing");
  const onPause = () => {
    if (!el.ended) emit("audio-paused");
  };
  const onEnded = () => emit("audio-ended");
  const onError = () => emit("audio-failed");

  el.addEventListener("playing", onPlaying);
  el.addEventListener("pause", onPause);
  el.addEventListener("ended", onEnded);
  el.addEventListener("error", onError);

  const startPlayback = () => {
    const requestedId = currentId;
    el.play().catch((error: unknown) => {
      if (requestedId !== currentId) return;
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError") return;
      emit(name === "NotAllowedError" ? "audio-blocked" : "audio-failed");
    });
  };

  return {
    async unlock() {
      currentId = null;
      el.src = SILENT_WAV;
      try {
        await el.play();
      } catch {
        return false;
      }
      const isStillSilent = currentId === null;
      if (isStillSilent) el.pause();
      return true;
    },
    play(pointId, src) {
      currentId = pointId;
      el.src = src;
      startPlayback();
    },
    pause() {
      el.pause();
    },
    resume() {
      startPlayback();
    },
    dispose() {
      currentId = null;
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
      el.pause();
    },
  };
}
