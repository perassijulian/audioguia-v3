import { formatDistance } from "../geo/format-distance";
import type { Testimony } from "./claims";
import { tourDurationS, walkDistanceM } from "./route-stats";
import { isPlaceholderVoice, type Tour } from "./schema";
import { currentRoute, type RoutedPoints } from "./walking-route";

export { formatDistance };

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
  walkways,
  route,
}: RoutedPoints & Pick<Tour, "audio">): string {
  return [
    formatPointCount(points.length),
    formatDistance(walkDistanceM({ points, walkways, route })),
    formatDuration(tourDurationS({ points, audio, walkways, route })),
  ].join(" · ");
}

export function distanceNotice(walk: RoutedPoints): string {
  const measured =
    currentRoute(walk) === null
      ? "en línea recta entre puntos"
      : "sobre el camino a pie entre los puntos";
  return `La distancia también es aproximada: se mide ${measured}.`;
}

export function audioDurationLabel(audio: Tour["audio"], pointId: string): string | null {
  return pointId in audio ? `Audio de ${formatDuration(audio[pointId].durationS)}` : null;
}

export function testimonyNotice({ teller, heardOn }: Pick<Testimony, "teller" | "heardOn">): string {
  const [year, month] = heardOn.split("-");
  const when = month
    ? new Date(`${heardOn}-01`).toLocaleDateString("es-AR", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      })
    : year;
  return `Relato oral: ${teller}, ${when}`;
}

export function aiNotice(audio: Tour["audio"]): string {
  const entries = Object.values(audio);
  const isOnlyTestTones =
    entries.length > 0 && entries.every(({ voice }) => isPlaceholderVoice(voice));
  return isOnlyTestTones
    ? "El guion está hecho con inteligencia artificial. Los audios son tonos de prueba, sin voz."
    : "El guion y la voz de este recorrido están hechos con inteligencia artificial.";
}
