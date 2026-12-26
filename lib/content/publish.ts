import {
  type ApprovalStatus,
  pointApprovalStatus,
  reviewStatus,
  tourApprovalStatus,
} from "./approvals";
import { type Claim, claimsOf, hasEnoughSources, TOUR_SUBJECT } from "./claims";
import { audioHash } from "./hashes";
import { type ContentIssue, TEST_TONE_VOICE, type Tour, type TourPoint } from "./schema";
import { INVISIBLE, visible } from "./visible";

export const MIN_SCRIPT_WORDS = 150;
export const MAX_SCRIPT_WORDS = 300;

const MARKUP = /<!--[^]*?(?:-->|$)|<[!?/a-z][^>]*(?:>|$)/gi;

export const wordCount = (script: string) =>
  script
    .replace(MARKUP, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word.replace(INVISIBLE, ""))).length;

function scriptProblems(script: string): string[] {
  const problems: string[] = [];
  const words = wordCount(script);
  if (words < MIN_SCRIPT_WORDS || words > MAX_SCRIPT_WORDS) {
    problems.push(
      `the script has ${words} words, it needs ${MIN_SCRIPT_WORDS} to ${MAX_SCRIPT_WORDS}`,
    );
  }
  if (script.search(MARKUP) !== -1) problems.push("the script has HTML, it must be plain text");
  const hidden = new Set(script.replace(/\r?\n/g, "").match(INVISIBLE));
  if (hidden.size > 0) {
    const list = [...hidden].map(visible).join(", ");
    problems.push(`the script has invisible or control characters: ${list}`);
  }
  return problems;
}

const REVIEW_PROBLEMS: Record<ApprovalStatus, string[]> = {
  missing: ["was not verified"],
  stale: ["changed after it was verified, verify it again"],
  current: [],
};

function claimProblems(claim: Claim): string[] {
  const { statement, type, verdict } = claim;
  const problems: string[] = [];
  if (!hasEnoughSources(claim)) {
    const needed =
      type === "hecho" ? "a primary or institutional source, or two independent ones" : "a source";
    problems.push(`"${statement}" needs ${needed}`);
  }
  if (verdict.status !== "respaldado") {
    problems.push(`"${statement}" has the verdict "${verdict.status}"`);
  }
  return problems;
}

function coordinateProblems({ claims }: Tour, { id, lat, lng }: TourPoint): string[] {
  const location = claims.coordinates[id];
  if (!location) return ["the coordinates are not in claims.json"];
  const problems: string[] = [];
  if (location.lat !== lat || location.lng !== lng) {
    problems.push("the coordinates that were checked are not the ones of the point");
  }
  if (location.sources.length === 0) problems.push("the coordinates need a source");
  if (location.verdict.status !== "respaldado") {
    problems.push(`the coordinates have the verdict "${location.verdict.status}"`);
  }
  return problems;
}

const issuesIn = (tour: Tour, path: string, subject: string, messages: string[]): ContentIssue[] =>
  messages.map((message) => ({ tour: tour.slug, path, message: `${subject}: ${message}` }));

/** Lo que falta para poder aprobar el título y la descripción. */
export const tourContentIssues = (tour: Tour): ContentIssue[] =>
  issuesIn(tour, "claims.json", TOUR_SUBJECT, [
    ...claimsOf(tour.claims, TOUR_SUBJECT).flatMap(claimProblems),
    ...REVIEW_PROBLEMS[reviewStatus(tour, TOUR_SUBJECT)],
  ]);

/** Lo que falta para poder aprobar un punto: guion, datos, coordenadas y verificación. */
export function pointContentIssues(tour: Tour, point: TourPoint): ContentIssue[] {
  const claims = claimsOf(tour.claims, point.id);
  return [
    ...scriptProblems(point.script).map((message) => ({
      tour: tour.slug,
      path: `points/${point.id}.md`,
      message,
    })),
    ...issuesIn(tour, "claims.json", point.id, [
      ...(claims.length === 0 ? ["has no claims"] : claims.flatMap(claimProblems)),
      ...coordinateProblems(tour, point),
      ...REVIEW_PROBLEMS[reviewStatus(tour, point.id)],
    ]),
  ];
}

const APPROVAL_PROBLEMS: Record<ApprovalStatus, string[]> = {
  missing: ["is not approved"],
  stale: ["the approval expired, the content changed"],
  current: [],
};

function audioProblems(tour: Tour, { id, script }: TourPoint): string[] {
  if (!Object.hasOwn(tour.audio, id)) return ["has no audio"];
  const { hash, voice, model, settings } = tour.audio[id];
  if (voice === TEST_TONE_VOICE) return ["is a test tone, not a voice"];
  if (hash !== audioHash(script, voice, model, settings)) {
    return ["the audio is old, the script or the voice changed"];
  }
  return [];
}

/** Lo que exige un recorrido publicado, además de las reglas de cualquier recorrido. */
export function publishIssues(tour: Tour): ContentIssue[] {
  if (tour.points.length === 0) {
    const message = "a published tour needs at least one point";
    return [{ tour: tour.slug, path: "tour.json", message }];
  }
  return [
    ...tourContentIssues(tour),
    ...issuesIn(tour, "approvals.json", TOUR_SUBJECT, APPROVAL_PROBLEMS[tourApprovalStatus(tour)]),
    ...tour.points.flatMap((point) => [
      ...pointContentIssues(tour, point),
      ...issuesIn(
        tour,
        "approvals.json",
        point.id,
        APPROVAL_PROBLEMS[pointApprovalStatus(tour, point)],
      ),
      ...issuesIn(tour, "audio.json", point.id, audioProblems(tour, point)),
    ]),
  ];
}
