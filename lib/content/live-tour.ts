import { createHash } from "node:crypto";
import type { Tour } from "./schema";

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
  }[];
}

export function toLiveTourData({ slug, title, points, audio }: Tour, debug: boolean): LiveTourData {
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
    })),
  };
}

// Coordinates, radii, titles and order change no file name, so the files alone cannot tell versions
// apart.
export function liveTourVersion(data: LiveTourData): string {
  return createHash("sha256").update(JSON.stringify(data)).digest("hex").slice(0, 16);
}
