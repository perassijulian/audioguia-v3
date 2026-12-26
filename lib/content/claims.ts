import { z } from "zod";
import { text } from "./text";

/** `subject` de los datos del título y la descripción del recorrido. */
export const TOUR_SUBJECT = "tour";

const sourceSchema = z.strictObject({
  url: z.url({ protocol: /^https?$/, hostname: z.regexes.domain }),
  title: text,
  consultedOn: z.iso.date(),
  supports: text,
  class: z.enum(["primaria", "institucional", "otra"]),
});

const reviewed = { note: text, date: z.iso.date() };

const verdictSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("pendiente") }),
  z.strictObject({ status: z.literal("respaldado"), ...reviewed }),
  z.strictObject({ status: z.literal("sin-respaldo"), ...reviewed }),
]);

const claimSchema = z.strictObject({
  subject: text,
  statement: text,
  type: z.enum(["hecho", "leyenda", "disputado"]),
  sources: z.array(sourceSchema),
  verdict: verdictSchema,
});

const locationSchema = z.strictObject({
  lat: z.number(),
  lng: z.number(),
  sources: z.array(sourceSchema),
  verdict: verdictSchema,
});

export const claimsFileSchema = z.strictObject({
  claims: z.array(claimSchema).default([]),
  coordinates: z.record(z.string(), locationSchema).default({}),
});

export type Source = z.output<typeof sourceSchema>;
export type Verdict = z.output<typeof verdictSchema>;
export type Claim = z.output<typeof claimSchema>;
/** Las coordenadas que se verificaron, para notar si el punto se movió después. */
export type LocationCheck = z.output<typeof locationSchema>;
export type ClaimsFile = z.output<typeof claimsFileSchema>;

export const EMPTY_CLAIMS: ClaimsFile = { claims: [], coordinates: {} };

export const claimsOf = ({ claims }: ClaimsFile, subject: string): Claim[] =>
  claims.filter((claim) => claim.subject === subject);

const ARCHIVED_URL = /^https?:\/\/web\.archive\.org\/web\/[^/]+\/(https?:\/\/.+)$/i;
const SECOND_LEVEL_NAMES = "ac co com edu gob gov int mil net org tur".split(" ");

/** Dominio registrado, sin subdominios. Una copia archivada cuenta como el sitio original. */
export function sourceSite(url: string): string {
  const original = ARCHIVED_URL.exec(url)?.[1] ?? url;
  const labels = new URL(original).hostname.split(".");
  const [secondLevel, country] = labels.slice(-2);
  const hasCountrySuffix = country?.length === 2 && SECOND_LEVEL_NAMES.includes(secondLevel);
  return labels.slice(hasCountrySuffix ? -3 : -2).join(".");
}

export function hasEnoughSources({ type, sources }: Pick<Claim, "type" | "sources">): boolean {
  if (type !== "hecho") return sources.length > 0;
  return (
    sources.some((source) => source.class !== "otra") ||
    new Set(sources.map(({ url }) => sourceSite(url))).size >= 2
  );
}

const TYPE_LABELS = { hecho: null, leyenda: "Leyenda", disputado: "Dato en disputa" } as const;

export interface ClaimEntry {
  label: string | null;
  text: string;
  sources: Source[];
}

/** Lo que la página muestra como fuentes de un punto o del recorrido. */
export function claimEntries(claims: ClaimsFile, subject: string): ClaimEntry[] {
  const location = claims.coordinates[subject];
  return [
    ...claimsOf(claims, subject).map(({ type, statement, sources }) => ({
      label: TYPE_LABELS[type],
      text: statement,
      sources,
    })),
    ...(location ? [{ label: null, text: "Ubicación en el mapa", sources: location.sources }] : []),
  ].filter(({ sources }) => sources.length > 0);
}
