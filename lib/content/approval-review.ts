import {
  type ApprovalsFile,
  type ApprovalStatus,
  pointApprovalStatus,
  tourApprovalStatus,
} from "./approvals";
import { type Claim, claimsOf, type Source, TOUR_SUBJECT, type Verdict } from "./claims";
import { approvalHash, tourApprovalHash } from "./hashes";
import { testimonyNotice } from "./labels";
import { pointContentIssues, tourContentIssues, wordCount } from "./publish";
import type { Tour, TourPoint } from "./schema";
import { visible } from "./visible";

export interface ReviewItem {
  /** Id del punto, o `tour` para el título y la descripción. */
  id: string;
  status: Exclude<ApprovalStatus, "current">;
  hash: string;
  /** Todo lo que cubre el hash, para leer antes de aprobar. */
  text: string;
  /** Con algún problema no se puede aprobar. */
  problems: string[];
}

export interface ReviewTerminal {
  date: string;
  print: (text: string) => void;
  /** Devuelve `null` si la terminal se cerró. */
  ask: (question: string) => Promise<string | null>;
  save: (approvals: ApprovalsFile) => Promise<void>;
}

const mapUrl = (lat: number, lng: number) =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=19/${lat}/${lng}`;

const describeVerdict = (verdict: Verdict) =>
  verdict.status === "pendiente"
    ? "Veredicto: pendiente"
    : `Veredicto: ${verdict.status} (${verdict.date}). ${visible(verdict.note)}`;

function describeSource(source: Source): string[] {
  if (source.kind === "testimonio") {
    return [`- ${visible(testimonyNotice(source))}`, `  Se contó: ${visible(source.account)}`];
  }
  return [
    `- ${visible(source.title)} (${source.class}, consultada el ${source.consultedOn})`,
    `  ${visible(source.url)}`,
    `  Se apoya en: ${visible(source.supports)}`,
  ];
}

const describeEvidence = ({ sources, verdict }: Pick<Claim, "sources" | "verdict">) =>
  [...sources.flatMap(describeSource), describeVerdict(verdict)].map((line) => `  ${line}`);

const describeClaims = (claims: Claim[]) => [
  `Datos: ${claims.length}`,
  ...claims.flatMap((claim) => [
    `[${claim.type}] ${visible(claim.statement)}`,
    ...describeEvidence(claim),
  ]),
];

const describeTour = ({ title, description, claims }: Tour) =>
  [
    `Título del recorrido: ${visible(title)}`,
    `Descripción: ${visible(description)}`,
    ...describeClaims(claimsOf(claims, TOUR_SUBJECT)),
  ].join("\n");

function describePoint({ claims }: Tour, { id, title, summary, lat, lng, script }: TourPoint) {
  const location = claims.coordinates[id];
  return [
    `Título: ${visible(title)}`,
    `Resumen: ${visible(summary)}`,
    `Guion: ${wordCount(script)} palabras`,
    ...script.split(/\r?\n/).map((line) => `  | ${visible(line)}`),
    ...describeClaims(claimsOf(claims, id)),
    `Coordenadas: ${lat}, ${lng}`,
    `  Mapa: ${mapUrl(lat, lng)}`,
    ...(location
      ? [`  Verificadas: ${location.lat}, ${location.lng}`, ...describeEvidence(location)]
      : ["  Sin verificar"]),
  ].join("\n");
}

const messagesOf = (issues: { message: string }[]) => issues.map(({ message }) => message);

/** Lo pendiente o vencido, con lo que se muestra y lo que impide aprobarlo. */
export function reviewItems(tour: Tour): ReviewItem[] {
  const items = [
    {
      id: TOUR_SUBJECT,
      status: tourApprovalStatus(tour),
      hash: tourApprovalHash(tour, tour.claims),
      text: describeTour(tour),
      problems: messagesOf(tourContentIssues(tour)),
    },
    ...tour.points.map((point) => ({
      id: point.id,
      status: pointApprovalStatus(tour, point),
      hash: approvalHash(point, tour.claims),
      text: describePoint(tour, point),
      problems: messagesOf(pointContentIssues(tour, point)),
    })),
  ];
  return items.flatMap(({ status, ...item }) => (status === "current" ? [] : [{ ...item, status }]));
}

function withApproval(tour: Tour, approvals: ApprovalsFile, { id, hash }: ReviewItem, date: string) {
  const approval = { hash, date };
  if (id === TOUR_SUBJECT) return { ...approvals, tour: approval };
  const points = Object.entries({ ...approvals.points, [id]: approval }).filter(([pointId]) =>
    tour.points.some((point) => point.id === pointId),
  );
  return { ...approvals, points: Object.fromEntries(points) };
}

export const isYes = (answer: string) => ["si", "sí"].includes(answer.trim().normalize().toLowerCase());

const STATUS_LABELS = { missing: "pendiente", stale: "vencida: el contenido cambió" };

/** Pregunta de a uno y guarda cada respuesta. Devuelve si quedó todo aprobado. */
export async function runReview(
  tour: Tour,
  { date, print, ask, save }: ReviewTerminal,
): Promise<boolean> {
  let approvals = tour.approvals;
  let isComplete = true;

  for (const item of reviewItems(tour)) {
    print(`\n=== ${item.id} (aprobación ${STATUS_LABELS[item.status]}) ===\n${item.text}`);
    if (item.problems.length > 0) {
      print("\nNo se puede aprobar todavía:");
      for (const problem of item.problems) print(`- ${visible(problem)}`);
      isComplete = false;
      continue;
    }
    const answer = await ask(`\nAprobás "${item.id}"? Escribí "si" para aprobar: `);
    if (answer === null) return false;
    if (!isYes(answer)) {
      print("Sin aprobar.");
      isComplete = false;
      continue;
    }
    approvals = withApproval(tour, approvals, item, date);
    await save(approvals);
    print("Aprobado.");
  }

  return isComplete;
}
