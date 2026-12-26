import { pointApprovalStatus, reviewStatus, tourApprovalStatus } from "./approvals";
import { type ClaimsFile, TOUR_SUBJECT, type Verdict } from "./claims";
import { reviewHash } from "./hashes";
import { pointContentIssues, tourContentIssues } from "./publish";
import type { Tour } from "./schema";

const PENDING: Verdict = { status: "pendiente" };

export const subjectsOf = ({ points }: Tour): string[] => [TOUR_SUBJECT, ...points.map(({ id }) => id)];

/** Deja los sujetos en `pendiente` y sin revisión. */
export const reopen = ({ claims, coordinates, reviews }: ClaimsFile, subjects: string[]): ClaimsFile => ({
  claims: claims.map((claim) =>
    subjects.includes(claim.subject) ? { ...claim, verdict: PENDING } : claim,
  ),
  coordinates: Object.fromEntries(
    Object.entries(coordinates).map(([id, location]) => [
      id,
      subjects.includes(id) ? { ...location, verdict: PENDING } : location,
    ]),
  ),
  reviews: Object.fromEntries(Object.entries(reviews).filter(([id]) => !subjects.includes(id))),
});

/** Lo que leyó el verificador: la copia que recibió y los sujetos que tenía que revisar. */
export interface Verification {
  copy: Tour;
  subjects: string[];
}

const contentHash = (tour: Tour, subject: string) =>
  reviewHash({ ...tour, claims: reopen(tour.claims, [subject]) }, subject);

function changedProblems(tour: Tour, { copy, subjects }: Verification, subject: string): string[] {
  if (!subjects.includes(subject)) return ["was not part of this verification"];
  if (!subjectsOf(copy).includes(subject) || contentHash(copy, subject) !== contentHash(tour, subject)) {
    return ["is not what the verifier read, verify it again"];
  }
  return [];
}

function contentProblems(tour: Tour, subject: string): string[] {
  const point = tour.points.find(({ id }) => id === subject);
  const issues = point ? pointContentIssues(tour, point) : tourContentIssues(tour);
  return issues.map(({ message }) => message);
}

/** Registra los sujetos que no tienen problemas y siguen como los leyó el verificador. */
export function recordReviews(
  tour: Tour,
  verification: Verification,
  subjects: string[],
  date: string,
): { claims: ClaimsFile; recorded: string[]; problems: string[] } {
  let { claims } = tour;
  const recorded: string[] = [];
  const problems: string[] = [];
  for (const subject of subjects) {
    const review = { hash: reviewHash(tour, subject), date };
    const candidate = { ...claims, reviews: { ...claims.reviews, [subject]: review } };
    const found = [
      ...changedProblems(tour, verification, subject).map((message) => `${subject}: ${message}`),
      ...contentProblems({ ...tour, claims: candidate }, subject),
    ];
    problems.push(...found);
    if (found.length > 0) continue;
    claims = candidate;
    recorded.push(subject);
  }
  return { claims, recorded, problems };
}

export const withoutReview = (tour: Tour): string[] =>
  subjectsOf(tour).filter((subject) => reviewStatus(tour, subject) !== "current");

export const expiredApprovals = (tour: Tour): string[] => [
  ...(tourApprovalStatus(tour) === "stale" ? [TOUR_SUBJECT] : []),
  ...tour.points
    .filter((point) => pointApprovalStatus(tour, point) === "stale")
    .map(({ id }) => id),
];
