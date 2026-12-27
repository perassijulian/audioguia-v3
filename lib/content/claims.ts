import { z } from "zod";
import { pastDate, pastMonthOrYear, sha256, text } from "./fields";
import { hasReadableOriginal, sourceSite } from "./source-site";

/** `subject` de los datos del título y la descripción del recorrido. */
export const TOUR_SUBJECT = "tour";

const webSourceSchema = z.strictObject({
  kind: z.undefined().optional(),
  url: z
    .url({ protocol: /^https?$/, hostname: z.regexes.domain })
    .refine(hasReadableOriginal, "the archived address does not say which page it copied"),
  title: text,
  consultedOn: pastDate,
  supports: text,
  class: z.enum(["primaria", "institucional", "otra"]),
});

/** Lo que alguien contó y nadie publicó. El repo es público: no dice quién es esa persona. */
const testimonySchema = z.strictObject({
  kind: z.literal("testimonio"),
  account: text,
  teller: text,
  heardOn: pastMonthOrYear,
});

const sourceSchema = z.discriminatedUnion("kind", [webSourceSchema, testimonySchema]);

const isWebSource = (source: Source): source is WebSource =>
  source.kind !== "testimonio";

const hasTestimony = (sources: Source[]): boolean => !sources.every(isWebSource);

const reviewed = { note: text, date: pastDate };

const verdictSchema = z.discriminatedUnion("status", [
  z.strictObject({ status: z.literal("pendiente") }),
  z.strictObject({ status: z.literal("respaldado"), ...reviewed }),
  z.strictObject({ status: z.literal("sin-respaldo"), ...reviewed }),
]);

const claimSchema = z
  .strictObject({
    subject: text,
    statement: text,
    type: z.enum(["hecho", "leyenda", "disputado"]),
    sources: z.array(sourceSchema),
    verdict: verdictSchema,
  })
  .refine(({ type, sources }) => type === "leyenda" || !hasTestimony(sources), {
    path: ["sources"],
    message: 'a testimony can only support a "leyenda"',
  });

const locationSchema = z.strictObject({
  lat: z.number(),
  lng: z.number(),
  sources: z
    .array(sourceSchema)
    .refine((sources) => !hasTestimony(sources), "a testimony cannot support coordinates"),
  verdict: verdictSchema,
});

export const claimsFileSchema = z.strictObject({
  claims: z.array(claimSchema).default([]),
  coordinates: z.record(z.string(), locationSchema).default({}),
  reviews: z.record(z.string(), z.strictObject({ hash: sha256, date: pastDate })).default({}),
});

export type WebSource = z.output<typeof webSourceSchema>;
export type Testimony = z.output<typeof testimonySchema>;
export type Source = WebSource | Testimony;
export type Verdict = z.output<typeof verdictSchema>;
export type Claim = z.output<typeof claimSchema>;
/** Las coordenadas que se verificaron, para notar si el punto se movió después. */
export type LocationCheck = z.output<typeof locationSchema>;
/** `reviews` guarda, por punto y para el recorrido, el `reviewHash` de lo que leyó el verificador. */
export type ClaimsFile = z.output<typeof claimsFileSchema>;

export const EMPTY_CLAIMS: ClaimsFile = { claims: [], coordinates: {}, reviews: {} };

export const claimsOf = ({ claims }: ClaimsFile, subject: string): Claim[] =>
  claims.filter((claim) => claim.subject === subject);

export function hasEnoughSources({ type, sources }: Pick<Claim, "type" | "sources">): boolean {
  if (type !== "hecho") return sources.length > 0;
  const webSources = sources.filter(isWebSource);
  return (
    webSources.some((source) => source.class !== "otra") ||
    new Set(webSources.map(({ url }) => sourceSite(url)).filter((site) => site !== null)).size >= 2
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

export interface SourceGroup {
  subject: string;
  title: string;
  entries: ClaimEntry[];
}

export function sourceGroups(
  claims: ClaimsFile,
  points: readonly { id: string; title: string }[],
): SourceGroup[] {
  return [{ id: TOUR_SUBJECT, title: "Sobre el recorrido" }, ...points]
    .map(({ id, title }) => ({ subject: id, title, entries: claimEntries(claims, id) }))
    .filter(({ entries }) => entries.length > 0);
}
