import { createHash } from "node:crypto";
import { type ClaimsFile, claimsOf, TOUR_SUBJECT } from "./claims";
import type { AudioSettings, Tour, TourPoint } from "./schema";

const sortKeys = (_key: string, value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

/** No depende del orden de las claves ni del formato del archivo. */
export const hashOf = (value: unknown) =>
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

/**
 * Lo que dejó verificado la revisión de un punto, o del recorrido con `tour`: lo mismo que se
 * aprueba, veredictos incluidos. Se calcula después de escribir los veredictos.
 */
export function reviewHash(
  tour: Pick<Tour, "title" | "description" | "points" | "claims">,
  subject: string,
): string {
  if (subject === TOUR_SUBJECT) return tourApprovalHash(tour, tour.claims);
  const point = tour.points.find(({ id }) => id === subject);
  if (!point) throw new Error(`"${subject}" is not a point of this tour`);
  return approvalHash(point, tour.claims);
}

export function audioHash(
  text: string,
  voice: string,
  model: string,
  settings: AudioSettings,
): string {
  return hashOf({ text, voice, model, settings });
}

export const fileHash = (content: Uint8Array) => createHash("sha256").update(content).digest("hex");

const shortHash = (hash: string) => hash.slice(0, 8);

/**
 * Ruta de un audio dentro de `public/`, sin extensión. Sale del contenido del archivo y no de lo
 * que se pidió: el mismo guion pagado dos veces suena distinto, y quien ya descargó el primero
 * tiene que ver una ruta nueva.
 */
export const audioPath = (slug: string, pointId: string, contentHash: string) =>
  `audio/${slug}/${pointId}.${shortHash(contentHash)}`;
