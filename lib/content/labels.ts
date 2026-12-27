import type { LatLng } from "../geo/distance";
import { routeDistanceM, tourDurationS } from "./route-stats";
import { isPlaceholderVoice, type Tour } from "./schema";

export function formatDistance(meters: number): string {
  const rounded = Math.round(meters / 10) * 10;
  if (rounded < 1000) return `${rounded} m`;
  return `${(rounded / 1000).toLocaleString("es-AR", { maximumFractionDigits: 1 })} km`;
}

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.ceil(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes} min`;
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`;
}

export function formatPointCount(count: number): string {
  return `${count} ${count === 1 ? "punto" : "puntos"}`;
}

export function tourFacts({
  points,
  audio,
}: {
  points: readonly LatLng[];
  audio: Tour["audio"];
}): string {
  return [
    formatPointCount(points.length),
    formatDistance(routeDistanceM(points)),
    formatDuration(tourDurationS({ points, audio })),
  ].join(" · ");
}

export function audioDurationLabel(audio: Tour["audio"], pointId: string): string | null {
  return pointId in audio ? `Audio de ${formatDuration(audio[pointId].durationS)}` : null;
}

export function aiNotice(audio: Tour["audio"]): string {
  const entries = Object.values(audio);
  const isOnlyTestTones =
    entries.length > 0 && entries.every(({ voice }) => isPlaceholderVoice(voice));
  return isOnlyTestTones
    ? "El guion está hecho con inteligencia artificial. Los audios son tonos de prueba, sin voz."
    : "El guion y la voz de este recorrido están hechos con inteligencia artificial.";
}
