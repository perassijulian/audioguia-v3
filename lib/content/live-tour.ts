import { createHash } from "node:crypto";
import type { Tour } from "./schema";
import { pathLines, type Vertex } from "./walking-route";

// What the live page receives.
export interface LiveTourData {
  slug: string;
  title: string;
  debug: boolean;
  points: {
    id: string;
    title: string;
    lat: number;
    lng: number;
    radiusM: number;
    audioSrc: string | null;
    /** `null` without audio. */
    durationS: number | null;
  }[];
  /** Las líneas que se dibujan entre los puntos. */
  path: Vertex[][];
}

export function toLiveTourData(
  { slug, title, points, audio, walkways, route }: Tour,
  debug: boolean,
): LiveTourData {
  return {
    slug,
    title,
    debug,
    points: points.map(({ id, title, lat, lng, radiusM }) => ({
      id,
      title,
      lat,
      lng,
      radiusM,
      audioSrc: id in audio ? `/${audio[id].file}` : null,
      durationS: id in audio ? audio[id].durationS : null,
    })),
    path: pathLines({ points, walkways, route }),
  };
}

// Coordinates, radii, titles, order and the walking path change no file name, so the files alone cannot tell versions
// apart.
export function liveTourVersion(data: LiveTourData): string {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 16);
}
