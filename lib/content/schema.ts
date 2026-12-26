import { z } from "zod";
import type { ApprovalsFile } from "./approvals";
import type { ClaimsFile } from "./claims";
import { text } from "./text";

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

/** Ajustes de la voz con los que se generó el audio. */
export type AudioSettings = Record<string, string | number | boolean>;

export interface AudioEntry {
  file: string;
  /** SHA-256 completo. El nombre del archivo lleva los primeros 8 caracteres. */
  hash: string;
  durationS: number;
  voice: string;
  model: string;
  settings: AudioSettings;
}

export interface Tour {
  slug: string;
  status: TourStatus;
  title: string;
  description: string;
  language: "es";
  image?: { src: string; alt: string; license: string; credit: string };
  points: TourPoint[];
  audio: Record<string, AudioEntry>;
  claims: ClaimsFile;
  approvals: ApprovalsFile;
}

export interface ContentIssue {
  tour: string;
  path: string;
  message: string;
}

const PUBLIC_PATH = /^[\w-][\w.-]*(\/[\w-][\w.-]*)*$/;
const publicPath = z
  .string()
  .regex(PUBLIC_PATH, "must be a relative path inside public/, like images/tour/cover.jpg");

export const tourFileSchema = z.strictObject({
  status: z.enum(["draft", "published"]),
  title: text,
  description: text,
  language: z.literal("es"),
  order: z.array(text),
  image: z.strictObject({ src: publicPath, alt: text, license: text, credit: text }).optional(),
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
      hash: z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 in hex"),
      durationS: z.number().positive(),
      voice: text,
      model: text,
      settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    }),
  ),
});
