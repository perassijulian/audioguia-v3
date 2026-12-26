import { z } from "zod";

export const text = z.string().trim().min(1);

export const sha256 = z.string().regex(/^[0-9a-f]{64}$/, "must be a SHA-256 in hex");

export const pastDate = z.iso
  .date()
  .refine((date) => date <= new Date().toISOString().slice(0, 10), "is in the future");
