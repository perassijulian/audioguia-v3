import type { EngineEvent, PointId } from "../tour-engine/types";

export type AudioPlayerEvent = Extract<EngineEvent, { type: `audio-${string}` }>;

export interface AudioPlayer {
  unlock(): Promise<boolean>;
  play(pointId: PointId, src: string): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export interface AudioProgress {
  positionS: number;
  /** `null` until the element knows it. */
  durationS: number | null;
}

// Apart from the engine: moving through an audio changes nothing of the tour until its end.
export interface AudioTimeline {
  getProgress(): AudioProgress;
  subscribeToProgress(listener: () => void): () => void;
  seekTo(positionS: number): void;
  skip(seconds: number): void;
}

const NO_PROGRESS: AudioProgress = { positionS: 0, durationS: null };
const PROGRESS_EVENTS = ["emptied", "durationchange", "timeupdate", "seeking"] as const;

const WAV_HEADER_BASE64 = "UklGRkYDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSID";
const SILENT_SAMPLES_BASE64 = "A".repeat(1072);
const SILENT_WAV = `data:audio/wav;base64,${WAV_HEADER_BASE64}${SILENT_SAMPLES_BASE64}`;

export function createAudioPlayer(
  el: HTMLAudioElement,
  onEvent: (event: AudioPlayerEvent) => void,
): AudioPlayer & AudioTimeline {
  let currentId: PointId | null = null;
  let hasSounded = false;
  let progress = NO_PROGRESS;
  const progressListeners = new Set<() => void>();

  const emit = (type: AudioPlayerEvent["type"]) => {
    if (currentId !== null) onEvent({ type, pointId: currentId });
  };

  const readProgress = (): AudioProgress => {
    if (currentId === null) return NO_PROGRESS;
    const { currentTime, duration } = el;
    const isKnown = Number.isFinite(duration) && duration > 0;
    return { positionS: currentTime, durationS: isKnown ? duration : null };
  };

  const publishProgress = () => {
    const next = readProgress();
    if (next.positionS === progress.positionS && next.durationS === progress.durationS) return;
    progress = next;
    progressListeners.forEach((listener) => listener());
  };

  const seekTo = (positionS: number) => {
    const { durationS } = readProgress();
    if (durationS === null) return;
    const targetS = Math.min(Math.max(positionS, 0), durationS);
    el.currentTime = targetS;
    publishProgress();
    // While it sounds, the element ends by itself. Paused, not every browser fires `ended`.
    if (targetS === durationS && el.paused) emit("audio-ended");
  };

  const onPlaying = () => {
    hasSounded = true;
    emit("audio-playing");
  };
  const onPause = () => {
    if (!el.ended) emit("audio-paused");
  };
  const onEnded = () => {
    // Changing src can emit a late end from the previous audio.
    if (el.ended || hasSounded) emit("audio-ended");
  };
  const onError = () => emit("audio-failed");
  // The lock screen can also move a paused audio to its end.
  const onSeeked = () => {
    publishProgress();
    if (el.paused && el.ended) emit("audio-ended");
  };

  el.addEventListener("playing", onPlaying);
  el.addEventListener("pause", onPause);
  el.addEventListener("ended", onEnded);
  el.addEventListener("error", onError);
  el.addEventListener("seeked", onSeeked);
  PROGRESS_EVENTS.forEach((type) => el.addEventListener(type, publishProgress));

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
      publishProgress();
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
      hasSounded = false;
      el.src = src;
      publishProgress();
      startPlayback();
    },
    pause() {
      el.pause();
    },
    resume() {
      startPlayback();
    },
    getProgress: () => progress,
    subscribeToProgress(listener) {
      progressListeners.add(listener);
      return () => {
        progressListeners.delete(listener);
      };
    },
    seekTo,
    skip(seconds) {
      seekTo(readProgress().positionS + seconds);
    },
    dispose() {
      currentId = null;
      el.removeEventListener("playing", onPlaying);
      el.removeEventListener("pause", onPause);
      el.removeEventListener("ended", onEnded);
      el.removeEventListener("error", onError);
      el.removeEventListener("seeked", onSeeked);
      PROGRESS_EVENTS.forEach((type) => el.removeEventListener(type, publishProgress));
      progressListeners.clear();
      el.pause();
    },
  };
}
