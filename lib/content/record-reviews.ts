import { pointApprovalStatus, reviewStatus, tourApprovalStatus } from "./approvals";
import { type ClaimsFile, TOUR_SUBJECT } from "./claims";
import { reviewHash } from "./hashes";
import { pointContentIssues, tourContentIssues } from "./publish";
import type { ContentIssue, Tour } from "./schema";

export interface RecordedReviews {
  claims: ClaimsFile;
  recorded: string[];
  issues: ContentIssue[];
}

/**
 * Agrega la revisión de cada sujeto sin problemas. Una vencida no se renueva: hay que borrarla para
 * verificar de nuevo, así un texto cambiado no queda sellado sin que nadie lo lea.
 */
export function recordReviews(tour: Tour, date: string): RecordedReviews {
  const withReview = (subject: string): Tour => {
    if (reviewStatus(tour, subject) !== "missing") return tour;
    const review = { hash: reviewHash(tour, subject), date };
    const reviews = { ...tour.claims.reviews, [subject]: review };
    return { ...tour, claims: { ...tour.claims, reviews } };
  };
  const checks = [
    { subject: TOUR_SUBJECT, issues: tourContentIssues(withReview(TOUR_SUBJECT)) },
    ...tour.points.map((point) => ({
      subject: point.id,
      issues: pointContentIssues(withReview(point.id), point),
    })),
  ];
  const recorded = checks
    .filter(({ subject, issues }) => issues.length === 0 && reviewStatus(tour, subject) === "missing")
    .map(({ subject }) => subject);
  const added = recorded.map((subject) => [subject, { hash: reviewHash(tour, subject), date }]);
  return {
    claims: {
      ...tour.claims,
      reviews: { ...tour.claims.reviews, ...Object.fromEntries(added) },
    },
    recorded,
    issues: checks.flatMap(({ issues }) => issues),
  };
}

export const expiredApprovals = (tour: Tour): string[] => [
  ...(tourApprovalStatus(tour) === "stale" ? [TOUR_SUBJECT] : []),
  ...tour.points
    .filter((point) => pointApprovalStatus(tour, point) === "stale")
    .map(({ id }) => id),
];
