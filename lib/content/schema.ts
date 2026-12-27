import { z } from "zod";
import type { ApprovalsFile } from "./approvals";
import type { ClaimsFile } from "./claims";
import { sha256, text } from "./fields";
import type { MapImage } from "./map-image";
import type { WalkingRoute, Walkway } from "./walking-route";

export const DEFAULT_RADIUS_M = 35;
export const MIN_RADIUS_M = 15;
export const MAX_RADIUS_M = 100;

export const TEST_TONE_VOICE = "test-tone";
export const FAKE_VOICE = "fake";

/** Audios que sirven para probar y no se pueden publicar. */
export const isPlaceholderVoice = (voice: string) =>
  voice === TEST_TONE_VOICE || voice === FAKE_VOICE;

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
  /** SHA-256 de lo que se pidió: texto, voz, modelo y ajustes. */
  hash: string;
  /**
   * SHA-256 del contenido del archivo, que lleva en el nombre los primeros 8 caracteres. Detecta
   * que lo reemplacen sin cambiarle el nombre.
   */
  fileHash: string;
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
  city: string;
  country: string;
  language: "es";
  image?: { src: string; alt: string; license: string; credit: string };
  points: TourPoint[];
  audio: Record<string, AudioEntry>;
  /** Los pasos que confirmó una persona. */
  walkways: Walkway[];
  /** El camino guardado, que puede estar vencido: ver `currentRoute`. */
  route: WalkingRoute | null;
  /** La imagen guardada, que puede estar vencida: ver `currentMapImage`. */
  mapImage: MapImage | null;
  claims: ClaimsFile;
  approvals: ApprovalsFile;
}

export interface ContentIssue {
  tour: string;
  path: string;
  message: string;
}

const PUBLIC_IMAGE = /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:avif|gif|jpe?g|png|webp)$/;
const publicImage = z
  .string()
  .regex(
    PUBLIC_IMAGE,
    "must be a relative path inside public/ to an avif, gif, jpg, png or webp, like images/tour/cover.jpg",
  );

export const tourFileSchema = z.strictObject({
  status: z.enum(["draft", "published"]),
  title: text,
  description: text,
  city: text,
  country: text,
  language: z.literal("es"),
  order: z.array(text),
  image: z.strictObject({ src: publicImage, alt: text, license: text, credit: text }).optional(),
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
      hash: sha256,
      fileHash: sha256,
      durationS: z.number().positive(),
      voice: text,
      model: text,
      settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
    }),
  ),
});
