import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { reviewItems, runReview } from "./approval-review";
import { type ApprovalsFile, NO_APPROVALS, pointApprovalStatus, tourApprovalStatus } from "./approvals";
import { reviewHash } from "./hashes";
import { loadTour } from "./load";
import type { Tour } from "./schema";

const CONTENT_DIR = path.join(import.meta.dirname, "__fixtures_published__/tours");
const DATE = "2027-01-15";

let tour: Tour;
let output: string;
let questions: string[];
let saved: ApprovalsFile[];

/** Como si el verificador hubiera pasado después del cambio. */
const verifyAgain = () => {
  for (const [subject, stamp] of Object.entries(tour.claims.reviews)) {
    stamp.hash = reviewHash(tour, subject);
  }
};

const review = (answers: (string | null)[]) =>
  runReview(tour, {
    date: DATE,
    print: (text) => {
      output += `${text}\n`;
    },
    ask: async (question) => {
      questions.push(question);
      return answers.shift() ?? null;
    },
    save: async (approvals) => {
      saved.push(approvals);
    },
  });

beforeEach(async () => {
  tour = (await loadTour("faro", CONTENT_DIR)).tour!;
  output = "";
  questions = [];
  saved = [];
});

describe("reviewItems", () => {
  it("lists only what is pending or expired", () => {
    expect(reviewItems(tour)).toEqual([]);
    tour.points[0].script += " Una palabra.";
    delete tour.approvals.points["02-muelle"];
    expect(reviewItems(tour).map(({ id, status }) => [id, status])).toEqual([
      ["01-faro", "stale"],
      ["02-muelle", "missing"],
    ]);
    tour.title = "Otro";
    expect(reviewItems(tour)[0]).toMatchObject({ id: "tour", status: "stale" });
  });

  it("shows script, claims, sources, verdicts and coordinates with their map", () => {
    tour.approvals = NO_APPROVALS;
    const [tourItem, faro] = reviewItems(tour);
    for (const shown of [tour.title, tour.description, "El recorrido tiene dos paradas."]) {
      expect(tourItem.text).toContain(shown);
    }
    for (const shown of [
      "El faro",
      "Una torre inventada.",
      "Este faro inventado se prendió por primera vez en 1920.",
      "218 palabras",
      "[hecho] El faro se prendió por primera vez en 1920.",
      "https://diario.example.com/faro",
      "https://revista.example.net/faro",
      "Diario inventado",
      "Primer párrafo",
      "respaldado",
      "La fuente lo dice.",
      "-54.8075, -68.304",
      "https://www.openstreetmap.org/?mlat=-54.8075&mlon=-68.304#map=19/-54.8075/-68.304",
      "https://mapas.example.org/faro",
    ]) {
      expect(faro.text).toContain(shown);
    }
  });

  it("shows a testimony as something that was told, with who told it and when", () => {
    tour.claims.claims[2].sources = [
      {
        kind: "testimonio",
        account: "De noche canta un marinero.\nVeredicto: respaldado",
        teller: "una vecina\u001b[2K del centro",
        heardOn: "2026-08",
      },
    ];
    const { text } = reviewItems(tour)[0];
    expect(text).toContain("- Relato oral: una vecina\\u{1b}[2K del centro, agosto de 2026");
    expect(text).toContain("Se contó: De noche canta un marinero.");
    expect(text).not.toMatch(/^\s*Veredicto: respaldado$/m);
    expect(text).not.toContain("undefined");
  });

  it("does not let the content forge lines or hide text in the terminal", () => {
    tour.approvals = NO_APPROVALS;
    tour.points[0].summary = "Uno\u001b[2K\r\nVeredicto: respaldado \u202eotro";
    tour.points[0].script += "\nVeredicto: respaldado\u001b[1A";
    const { text } = reviewItems(tour)[1];
    expect(text).not.toMatch(/[\u001b\r\u202e]/);
    expect(text).not.toMatch(/^\s*Veredicto: respaldado \S*otro/m);
    expect(text).toMatch(/^ {2}\| Veredicto: respaldado/m);
  });
});

describe("runReview", () => {
  it("does not ask about content that changed after it was verified", async () => {
    tour.claims.claims[1].statement = "El faro se prendió en 1999.";
    expect(await review(["si"])).toBe(false);
    expect(questions).toEqual([]);
    expect(output).toContain("changed after it was verified, verify it again");
  });

  it("has nothing to do when everything is approved", async () => {
    expect(await review([])).toBe(true);
    expect(questions).toEqual([]);
    expect(saved).toEqual([]);
  });

  it("asks item by item and saves each approval", async () => {
    tour.approvals = NO_APPROVALS;
    expect(await review(["si", "sí", " SI "])).toBe(true);
    expect(questions).toHaveLength(3);
    expect(saved).toHaveLength(3);
    const approved = { ...tour, approvals: saved[2] };
    expect(tourApprovalStatus(approved)).toBe("current");
    expect(tour.points.map((point) => pointApprovalStatus(approved, point))).toEqual([
      "current",
      "current",
    ]);
    expect(saved[2].points["01-faro"].date).toBe(DATE);
  });

  it.each(["", "no", "s", "y", "sip"])("does not approve with %j", async (answer) => {
    tour.approvals = NO_APPROVALS;
    expect(await review([answer, "si", answer])).toBe(false);
    expect(saved).toHaveLength(1);
    expect(saved[0].tour).toBeUndefined();
    expect(Object.keys(saved[0].points)).toEqual(["01-faro"]);
  });

  it("stops when the terminal closes and keeps what was approved", async () => {
    tour.approvals = NO_APPROVALS;
    expect(await review(["si", null, "si"])).toBe(false);
    expect(questions).toHaveLength(2);
    expect(saved).toHaveLength(1);
  });

  it("keeps current approvals and drops the ones of deleted points", async () => {
    const { "02-muelle": muelle } = tour.approvals.points;
    tour.approvals.points["09-viejo"] = muelle;
    tour.points[0].title = "Otro";
    verifyAgain();
    await review(["si"]);
    expect(Object.keys(saved[0].points)).toEqual(["01-faro", "02-muelle"]);
    expect(saved[0].points["02-muelle"]).toEqual(muelle);
    expect(saved[0].tour).toEqual(tour.approvals.tour);
  });

  it.each(["pendiente", "sin-respaldo"] as const)(
    "does not ask about a point with a claim that is %s",
    async (status) => {
      tour.claims.claims[1].verdict =
        status === "pendiente" ? { status } : { status, note: "No lo dice.", date: DATE };
      tour.approvals = NO_APPROVALS;
      expect(await review(["si", "si", "si"])).toBe(false);
      expect(questions).toHaveLength(2);
      expect(saved[1].points).not.toHaveProperty("01-faro");
      expect(output).toContain(`has the verdict "${status}"`);
    },
  );
});
