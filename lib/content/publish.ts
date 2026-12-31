import {
  type ApprovalStatus,
  pointApprovalStatus,
  reviewStatus,
  tourApprovalStatus,
} from "./approvals";
import { type Claim, claimsOf, hasEnoughSources, TOUR_SUBJECT } from "./claims";
import { audioHash } from "./hashes";
import { MAP_FILE } from "./map-image";
import { type ContentIssue, FAKE_VOICE, TEST_TONE_VOICE, type Tour, type TourPoint } from "./schema";
import { INVISIBLE, visible } from "./visible";
import { ROUTE_FILE } from "./walking-route";

export const MIN_SCRIPT_WORDS = 150;
export const MAX_SCRIPT_WORDS = 300;

/** Recorridos aprobados y grabados cuando el máximo era mayor. No se suman nuevos. */
const LONGER_MAX_SCRIPT_WORDS = new Map([["casas-de-chapa-y-madera", 420]]);

const HTML = /<[!?/a-z]|&(?:#\d+|#x[\da-f]+|[a-z][a-z\d]*);/i;
const MARKDOWN = /\*\*|`|\[[^\]]*\]\(|^ {0,3}#{1,6}(?:\s|$)/m;
const EMPHASIS = /(?<![\p{L}\p{N}])([*_])(?=[^\s*_])[^*_\n]*(?<=\S)\1(?![\p{L}\p{N}])/u;
// Un signo suelto o doble (`a <b`, `<<Faro>>`) no esconde palabras: se cuentan.
const HTML_COMMENT = /<!--[^]*?(?:-->|$)/g;
const HTML_TAG = /(?<!<)<\/?[a-z][^<>]*>(?!>)/gi;

export const wordCount = (script: string) =>
  script
    .replace(HTML_COMMENT, " ")
    .replace(HTML_TAG, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word.replace(INVISIBLE, ""))).length;

function hiddenCharProblems(name: string, text: string): string[] {
  const hidden = new Set(text.replace(/\r?\n/g, "").match(INVISIBLE));
  if (hidden.size === 0) return [];
  return [`${name} has invisible or control characters: ${[...hidden].map(visible).join(", ")}`];
}

function pointTextProblems(slug: string, { title, summary, script }: TourPoint): string[] {
  const maxWords = LONGER_MAX_SCRIPT_WORDS.get(slug) ?? MAX_SCRIPT_WORDS;
  const problems = [
    ...hiddenCharProblems("the title", title),
    ...hiddenCharProblems("the summary", summary),
  ];
  const words = wordCount(script);
  if (words < MIN_SCRIPT_WORDS || words > maxWords) {
    problems.push(`the script has ${words} words, it needs ${MIN_SCRIPT_WORDS} to ${maxWords}`);
  }
  if (HTML.test(script)) problems.push("the script has HTML, it must be plain text");
  if (MARKDOWN.test(script) || EMPHASIS.test(script)) {
    problems.push("the script has Markdown, it must be plain text");
  }
  return [...problems, ...hiddenCharProblems("the script", script)];
}

const REVIEW_PROBLEMS: Record<ApprovalStatus, string[]> = {
  missing: ["was not verified"],
  stale: ["changed after it was verified, verify it again"],
  current: [],
};

function claimProblems(claim: Claim): string[] {
  const { statement, type, verdict } = claim;
  const problems = hiddenCharProblems(`"${statement}"`, statement);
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
export const tourContentIssues = (tour: Tour): ContentIssue[] => [
  ...[
    ...hiddenCharProblems("the title", tour.title),
    ...hiddenCharProblems("the description", tour.description),
  ].map((message) => ({ tour: tour.slug, path: "tour.json", message })),
  ...issuesIn(tour, "claims.json", TOUR_SUBJECT, [
    ...claimsOf(tour.claims, TOUR_SUBJECT).flatMap(claimProblems),
    ...REVIEW_PROBLEMS[reviewStatus(tour, TOUR_SUBJECT)],
  ]),
];

/** Lo que falta para poder aprobar un punto: textos, datos, coordenadas y verificación. */
export function pointContentIssues(tour: Tour, point: TourPoint): ContentIssue[] {
  const claims = claimsOf(tour.claims, point.id);
  return [
    ...pointTextProblems(tour.slug, point).map((message) => ({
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

/** Lo que falta para poder generar el audio de un punto: lo mismo que exige publicarlo. */
export const pointApprovalIssues = (tour: Tour, point: TourPoint): ContentIssue[] => [
  ...pointContentIssues(tour, point),
  ...issuesIn(
    tour,
    "approvals.json",
    point.id,
    APPROVAL_PROBLEMS[pointApprovalStatus(tour, point)],
  ),
];

function audioProblems(tour: Tour, { id, script }: TourPoint): string[] {
  if (!Object.hasOwn(tour.audio, id)) return ["has no audio"];
  const { hash, voice, model, settings } = tour.audio[id];
  if (voice === TEST_TONE_VOICE) return ["is a test tone, not a voice"];
  if (voice === FAKE_VOICE) return ["was made by the fake provider, not a voice"];
  if (hash !== audioHash(script, voice, model, settings)) {
    return ["the audio is old, the script or the voice changed"];
  }
  return [];
}

/** Uno vencido lo informa la validación de cualquier recorrido. Con un solo punto no hay camino. */
function missingRoute({ slug, points, route }: Tour): ContentIssue[] {
  if (route !== null || points.length < 2) return [];
  const message = `a published tour needs its walking route: run pnpm content:route ${slug}`;
  return [{ tour: slug, path: ROUTE_FILE, message }];
}

/** Una vencida, o sin su archivo, la informa la validación de cualquier recorrido. */
function missingMapImage({ slug, mapImage }: Tour): ContentIssue[] {
  if (mapImage !== null) return [];
  const message = `a published tour needs the image of its walk: run pnpm content:map ${slug}`;
  return [{ tour: slug, path: MAP_FILE, message }];
}

/** Lo que exige un recorrido publicado, además de las reglas de cualquier recorrido. */
export function publishIssues(tour: Tour): ContentIssue[] {
  if (tour.points.length === 0) {
    const message = "a published tour needs at least one point";
    return [{ tour: tour.slug, path: "tour.json", message }];
  }
  return [
    ...missingRoute(tour),
    ...missingMapImage(tour),
    ...tourContentIssues(tour),
    ...issuesIn(tour, "approvals.json", TOUR_SUBJECT, APPROVAL_PROBLEMS[tourApprovalStatus(tour)]),
    ...tour.points.flatMap((point) => [
      ...pointApprovalIssues(tour, point),
      ...issuesIn(tour, "audio.json", point.id, audioProblems(tour, point)),
    ]),
  ];
}
