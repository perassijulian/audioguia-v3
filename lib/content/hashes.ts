import { createHash } from "node:crypto";
import { type Claim, type ClaimsFile, claimsOf, type LocationCheck, TOUR_SUBJECT } from "./claims";
import type { AudioSettings, Tour, TourPoint } from "./schema";

const sortKeys = (_key: string, value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

/** No depende del orden de las claves ni del formato del archivo. */
const hashOf = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value, sortKeys)).digest("hex");

/**
 * No cubre el radio: ajustarlo en la calle no cambia lo que se leyó y aprobó. Tampoco `reviews`:
 * se exige vigente aparte, y repetir una verificación con el mismo resultado no vence nada.
 */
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

const withoutVerdict = (checked: Claim | LocationCheck) => ({ ...checked, verdict: undefined });

/**
 * Lo que leyó el verificador de un punto, o del recorrido con `tour`: textos, datos y coordenadas
 * con sus fuentes. No cubre los veredictos ni `reviews`, así se puede calcular antes o después de
 * escribirlos.
 */
export function reviewHash(
  { title, description, points, claims }: Pick<Tour, "title" | "description" | "points" | "claims">,
  subject: string,
): string {
  const read = claimsOf(claims, subject).map(withoutVerdict);
  if (subject === TOUR_SUBJECT) return hashOf({ title, description, claims: read });

  const point = points.find(({ id }) => id === subject);
  if (!point) throw new Error(`"${subject}" is not a point of this tour`);
  const { summary, script, lat, lng } = point;
  const location = claims.coordinates[subject];
  return hashOf({
    title: point.title,
    summary,
    script,
    lat,
    lng,
    claims: read,
    location: location ? withoutVerdict(location) : null,
  });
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
