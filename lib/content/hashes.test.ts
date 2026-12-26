import { describe, expect, it } from "vitest";
import type { Claim, ClaimsFile } from "./claims";
import { approvalHash, audioHash, reviewHash, tourApprovalHash } from "./hashes";
import type { TourPoint } from "./schema";

const claim = (subject: string): Claim => ({
  subject,
  statement: "El faro es de 1920.",
  type: "hecho",
  sources: [
    {
      url: "https://example.com/nota",
      title: "Nota",
      consultedOn: "2026-12-26",
      supports: "Segundo párrafo",
      class: "primaria",
    },
  ],
  verdict: { status: "respaldado", note: "Lo dice", date: "2026-12-26" },
});

const point: TourPoint = {
  id: "01-uno",
  title: "Uno",
  summary: "Resumen",
  lat: -54.8,
  lng: -68.3,
  radiusM: 35,
  script: "Guion.",
};

const place = { lat: -54.8, lng: -68.3, sources: claim("x").sources, verdict: claim("x").verdict };

const claims: ClaimsFile = {
  claims: [claim("01-uno"), claim("tour")],
  coordinates: { "01-uno": place },
  reviews: {},
};

const reverseKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(reverseKeys);
  if (typeof value !== "object" || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([key, inner]) => [key, reverseKeys(inner)]),
  );
};

const editClaim = (index: number, changes: Partial<Claim>): ClaimsFile => ({
  ...claims,
  claims: claims.claims.map((item, i) => (i === index ? { ...item, ...changes } : item)),
});

describe("approvalHash", () => {
  const hash = approvalHash(point, claims);

  it("is a SHA-256 in hex", () => expect(hash).toMatch(/^[0-9a-f]{64}$/));

  it("does not depend on the order of the keys", () => {
    expect(approvalHash(reverseKeys(point) as typeof point, reverseKeys(claims) as ClaimsFile)).toBe(hash);
  });

  it.each([
    ["title", { title: "Otro" }],
    ["summary", { summary: "Otro" }],
    ["script", { script: "Guion!" }],
    ["lat", { lat: -54.8001 }],
    ["lng", { lng: -68.3001 }],
  ])("changes with %s", (_field, changes) => {
    expect(approvalHash({ ...point, ...changes }, claims)).not.toBe(hash);
  });

  it.each<[string, ClaimsFile]>([
    ["a statement", editClaim(0, { statement: "Otro" })],
    ["a type", editClaim(0, { type: "leyenda" })],
    ["the sources", editClaim(0, { sources: [] })],
    ["a verdict", editClaim(0, { verdict: { status: "pendiente" } })],
    ["the location check", { ...claims, coordinates: {} }],
  ])("changes with %s", (_name, changed) => {
    expect(approvalHash(point, changed)).not.toBe(hash);
  });

  it("ignores the radius and the claims of others", () => {
    const wider: TourPoint = { ...point, radiusM: 50 };
    expect(approvalHash(wider, claims)).toBe(hash);
    expect(approvalHash(point, editClaim(1, { statement: "Otro" }))).toBe(hash);
  });
});

describe("reviewHash", () => {
  const tour = { title: "Recorrido", description: "Descripción", points: [point], claims };
  const pending = { status: "pendiente" } as const;
  const ofPoint = reviewHash(tour, "01-uno");
  const ofTour = reviewHash(tour, "tour");

  it.each([
    ["title", { title: "Otro" }],
    ["summary", { summary: "Otro" }],
    ["script", { script: "Guion!" }],
    ["lat", { lat: -54.8001 }],
    ["lng", { lng: -68.3001 }],
  ])("of a point changes with %s", (_field, changes) => {
    expect(reviewHash({ ...tour, points: [{ ...point, ...changes }] }, "01-uno")).not.toBe(ofPoint);
  });

  it.each<[string, ClaimsFile]>([
    ["a statement", editClaim(0, { statement: "Otro" })],
    ["a type", editClaim(0, { type: "leyenda" })],
    ["the sources", editClaim(0, { sources: [] })],
    ["the sources of the location", { ...claims, coordinates: { "01-uno": { ...place, sources: [] } } }],
  ])("of a point changes with %s", (_name, changed) => {
    expect(reviewHash({ ...tour, claims: changed }, "01-uno")).not.toBe(ofPoint);
  });

  it("of the tour changes with the title, the description and its claims", () => {
    expect(reviewHash({ ...tour, title: "Otro" }, "tour")).not.toBe(ofTour);
    expect(reviewHash({ ...tour, description: "Otra" }, "tour")).not.toBe(ofTour);
    const changed = editClaim(1, { statement: "Otro" });
    expect(reviewHash({ ...tour, claims: changed }, "tour")).not.toBe(ofTour);
    expect(reviewHash({ ...tour, claims: changed }, "01-uno")).toBe(ofPoint);
  });

  it.each<[string, string, ClaimsFile]>([
    ["a verdict of a point", "01-uno", editClaim(0, { verdict: pending })],
    ["a verdict of the tour", "tour", editClaim(1, { verdict: pending })],
    [
      "the verdict of the location",
      "01-uno",
      { ...claims, coordinates: { "01-uno": { ...place, verdict: pending } } },
    ],
  ])("changes with %s", (_name, subject, changed) => {
    expect(reviewHash({ ...tour, claims: changed }, subject)).not.toBe(reviewHash(tour, subject));
  });

  it("ignores the reviews, which are written after it", () => {
    const reviews = { "01-uno": { hash: ofPoint, date: "2026-12-26" } };
    expect(reviewHash({ ...tour, claims: { ...claims, reviews } }, "01-uno")).toBe(ofPoint);
    expect(reviewHash({ ...tour, claims: { ...claims, reviews } }, "tour")).toBe(ofTour);
  });

  it("does not accept an unknown subject", () => {
    expect(() => reviewHash(tour, "09-nada")).toThrow("09-nada");
  });

  it("a new review does not expire the approval", () => {
    const reviews = { "01-uno": { hash: ofPoint, date: "2026-12-26" } };
    expect(approvalHash(point, { ...claims, reviews })).toBe(approvalHash(point, claims));
  });
});

describe("tourApprovalHash", () => {
  const tour = { title: "Recorrido", description: "Descripción" };
  const hash = tourApprovalHash(tour, claims);

  it("changes with the title, the description and its own claims", () => {
    expect(tourApprovalHash({ ...tour, title: "Otro" }, claims)).not.toBe(hash);
    expect(tourApprovalHash({ ...tour, description: "Otra" }, claims)).not.toBe(hash);
    expect(tourApprovalHash(tour, editClaim(1, { statement: "Otro" }))).not.toBe(hash);
  });

  it("ignores the claims of the points", () => {
    expect(tourApprovalHash(tour, editClaim(0, { statement: "Otro" }))).toBe(hash);
  });
});

describe("audioHash", () => {
  const hash = audioHash("Guion.", "voz", "modelo", { stability: 0.5, boost: true });

  it("does not depend on the order of the settings", () => {
    expect(audioHash("Guion.", "voz", "modelo", { boost: true, stability: 0.5 })).toBe(hash);
  });

  it("changes with the text, the voice, the model and the settings", () => {
    const others = [
      audioHash("Guion!", "voz", "modelo", { stability: 0.5, boost: true }),
      audioHash("Guion.", "otra", "modelo", { stability: 0.5, boost: true }),
      audioHash("Guion.", "voz", "otro", { stability: 0.5, boost: true }),
      audioHash("Guion.", "voz", "modelo", { stability: 0.6, boost: true }),
    ];
    expect(new Set([hash, ...others]).size).toBe(5);
  });
});
