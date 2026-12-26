import { z } from "zod";

export const DEFAULT_RADIUS_M = 35;
export const MIN_RADIUS_M = 15;
export const MAX_RADIUS_M = 100;

export const TEST_TONE_VOICE = "test-tone";

export type TourStatus = "draft" | "published";

export interface TourPoint {
  id: string;
  title: string;
  summary: string;
  lat: number;
  lng: number;
  radiusM: number;
  script: string;
}

export interface AudioEntry {
  file: string;
  hash: string;
  durationS: number;
  voice: string;
  model: string;
}

export interface Tour {
  slug: string;
  status: TourStatus;
  title: string;
  description: string;
  language: "es";
  image?: { src: string; license: string; credit: string };
  points: TourPoint[];
  audio: Record<string, AudioEntry>;
}

export interface ContentIssue {
  tour: string;
  path: string;
  message: string;
}

const text = z.string().trim().min(1);

export const tourFileSchema = z.strictObject({
  status: z.enum(["draft", "published"]),
  title: text,
  description: text,
  language: z.literal("es"),
  order: z.array(text),
  image: z.strictObject({ src: text, license: text, credit: text }).optional(),
});

export const pointFrontmatterSchema = z.strictObject({
  title: text,
  summary: text,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radiusM: z.number().min(MIN_RADIUS_M).max(MAX_RADIUS_M).default(DEFAULT_RADIUS_M),
});

export const audioFileSchema = z.strictObject({
  points: z.record(
    z.string(),
    z.strictObject({
      file: text,
      hash: text,
      durationS: z.number().positive(),
      voice: text,
      model: text,
    }),
  ),
});
