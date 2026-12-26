import { z } from "zod";
import { approvalHash, tourApprovalHash } from "./hashes";
import type { Tour, TourPoint } from "./schema";

const approvalSchema = z.strictObject({
  hash: z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 in hex"),
  date: z.iso.date(),
});

export const approvalsFileSchema = z.strictObject({
  tour: approvalSchema.optional(),
  points: z.record(z.string(), approvalSchema).default({}),
});

export type Approval = z.output<typeof approvalSchema>;
export type ApprovalsFile = z.output<typeof approvalsFileSchema>;
export type ApprovalStatus = "missing" | "stale" | "current";

export const NO_APPROVALS: ApprovalsFile = { points: {} };

const statusOf = (approval: Approval | undefined, hash: string): ApprovalStatus => {
  if (!approval) return "missing";
  return approval.hash === hash ? "current" : "stale";
};

export const pointApprovalStatus = (
  { approvals, claims }: Pick<Tour, "approvals" | "claims">,
  point: TourPoint,
): ApprovalStatus => statusOf(approvals.points[point.id], approvalHash(point, claims));

export const tourApprovalStatus = (
  tour: Pick<Tour, "title" | "description" | "approvals" | "claims">,
): ApprovalStatus => statusOf(tour.approvals.tour, tourApprovalHash(tour, tour.claims));
