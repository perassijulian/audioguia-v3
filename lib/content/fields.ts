import { z } from "zod";

export const text = z.string().trim().min(1);

export const sha256 = z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 in hex");

const isPast = (date: string) => date <= new Date().toISOString().slice(0, 10);

export const pastDate = z.iso.date().refine(isPast, "is in the future");

export const pastMonthOrYear = z
  .string()
  .regex(/^\d{4}(?:-(?:0[1-9]|1[0-2]))?$/, "must be a year or a month, like 2026 or 2026-08")
  .refine(isPast, "is in the future");
