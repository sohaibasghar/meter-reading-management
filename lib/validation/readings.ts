import { z } from "zod";

export const EARLIEST_MONTH = "2026-06"; // FR-022

// Accepts "YYYY-MM" (from a month input) or "YYYY-MM-DD"; normalizes to YYYY-MM-01.
const billingMonth = z
  .string()
  .regex(/^\d{4}-\d{2}(-\d{2})?$/, "Invalid month.")
  .transform((v) => `${v.slice(0, 7)}-01`)
  .refine((v) => v.slice(0, 7) >= EARLIEST_MONTH, {
    message: "Earliest supported month is June 2026.",
  });

const nonNegative = z.coerce.number().min(0, "Must be zero or greater.");
const readingDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date.");
const notes = z.string().trim().max(500).optional().or(z.literal(""));

export const meterSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(255),
  type: z.enum(["green", "simple"]),
  meterNumber: z.string().trim().max(100).optional().or(z.literal("")),
  installationDate: readingDate.optional().or(z.literal("")),
});

export const greenReadingSchema = z.object({
  meterId: z.string().uuid(),
  billingMonth,
  importPeak: nonNegative,
  importOffPeak: nonNegative,
  exportPeak: nonNegative,
  exportOffPeak: nonNegative,
  readingDate,
  notes,
  allowOverride: z.coerce.boolean().optional().default(false),
});

export const simpleReadingSchema = z.object({
  meterId: z.string().uuid(),
  billingMonth,
  currentReading: nonNegative,
  readingDate,
  notes,
  allowOverride: z.coerce.boolean().optional().default(false),
});

export type MeterInput = z.infer<typeof meterSchema>;
export type GreenReadingInput = z.infer<typeof greenReadingSchema>;
export type SimpleReadingInput = z.infer<typeof simpleReadingSchema>;
