import { createHash } from "node:crypto";
import { type ClaimsFile, claimsOf, TOUR_SUBJECT } from "./claims";
import type { AudioSettings, Tour, TourPoint } from "./schema";

const sortKeys = (_key: string, value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

/** No depende del orden de las claves ni del formato del archivo. */
const hashOf = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value, sortKeys)).digest("hex");

/** No cubre el radio: ajustarlo en la calle no cambia lo que se leyó y aprobó. */
export function approvalHash(
  { id, title, summary, script, lat, lng }: Omit<TourPoint, "radiusM">,
  claims: ClaimsFile,
): string {
  return hashOf({
    title,
    summary,
    script,
    lat,
    lng,
    claims: claimsOf(claims, id),
    location: claims.coordinates[id] ?? null,
  });
}

export function tourApprovalHash(
  { title, description }: Pick<Tour, "title" | "description">,
  claims: ClaimsFile,
): string {
  return hashOf({ title, description, claims: claimsOf(claims, TOUR_SUBJECT) });
}

export function audioHash(
  text: string,
  voice: string,
  model: string,
  settings: AudioSettings,
): string {
  return hashOf({ text, voice, model, settings });
}

/** Parte del hash que lleva el nombre del archivo de audio. */
export const shortHash = (hash: string) => hash.slice(0, 8);
