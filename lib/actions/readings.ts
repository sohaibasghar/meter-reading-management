"use server";

import { and, asc, eq, lt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import {
  db,
  meters,
  greenMeterReadings,
  simpleMeterReadings,
} from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { greenReadingSchema, simpleReadingSchema } from "@/lib/validation/readings";
import { fail, ok, type ActionResult } from "@/lib/action-result";

async function ownedActiveMeter(
  userId: string,
  meterId: string,
  type: "green" | "simple",
) {
  const rows = await db
    .select()
    .from(meters)
    .where(and(eq(meters.id, meterId), eq(meters.userId, userId)))
    .limit(1);
  const m = rows[0];
  if (!m || m.type !== type) return { error: "Not found" as const };
  if (!m.isActive) return { error: "This meter is inactive." as const };
  return { meter: m };
}

function revalidateAll() {
  revalidatePath("/readings");
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/meters");
}

export async function saveGreenReading(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const { userId } = await requireUser();
  const parsed = greenReadingSchema.safeParse({
    meterId: formData.get("meterId"),
    billingMonth: formData.get("billingMonth"),
    importPeak: formData.get("importPeak"),
    importOffPeak: formData.get("importOffPeak"),
    exportPeak: formData.get("exportPeak"),
    exportOffPeak: formData.get("exportOffPeak"),
    readingDate: formData.get("readingDate"),
    notes: formData.get("notes") || undefined,
    allowOverride: formData.get("allowOverride") ?? false,
  });
  if (!parsed.success) return fail(undefined, parsed.error.flatten().fieldErrors);
  const d = parsed.data;

  const check = await ownedActiveMeter(userId, d.meterId, "green");
  if ("error" in check) return fail(check.error);

  // Previous recorded month (for non-decreasing validation)
  const prevRows = await db
    .select()
    .from(greenMeterReadings)
    .where(
      and(
        eq(greenMeterReadings.meterId, d.meterId),
        lt(greenMeterReadings.billingMonth, d.billingMonth),
      ),
    )
    .orderBy(asc(greenMeterReadings.billingMonth));
  const prev = prevRows[prevRows.length - 1];
  if (prev && !d.allowOverride) {
    if (
      d.importPeak < Number(prev.importPeak) ||
      d.importOffPeak < Number(prev.importOffPeak) ||
      d.exportPeak < Number(prev.exportPeak) ||
      d.exportOffPeak < Number(prev.exportOffPeak)
    ) {
      return fail(
        "Reading is below the previous month. Enable override for a meter replacement/rollover.",
      );
    }
  }

  const values = {
    importPeak: String(d.importPeak),
    importOffPeak: String(d.importOffPeak),
    exportPeak: String(d.exportPeak),
    exportOffPeak: String(d.exportOffPeak),
    readingDate: d.readingDate,
    notes: d.notes || null,
  };

  const existing = await db
    .select({ id: greenMeterReadings.id })
    .from(greenMeterReadings)
    .where(
      and(
        eq(greenMeterReadings.meterId, d.meterId),
        eq(greenMeterReadings.billingMonth, d.billingMonth),
      ),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(greenMeterReadings)
      .set(values)
      .where(eq(greenMeterReadings.id, existing[0].id));
  } else {
    await db
      .insert(greenMeterReadings)
      .values({ meterId: d.meterId, billingMonth: d.billingMonth, ...values });
  }

  revalidateAll();
  return ok();
}

export async function saveSimpleReading(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const { userId } = await requireUser();
  const parsed = simpleReadingSchema.safeParse({
    meterId: formData.get("meterId"),
    billingMonth: formData.get("billingMonth"),
    currentReading: formData.get("currentReading"),
    readingDate: formData.get("readingDate"),
    notes: formData.get("notes") || undefined,
    allowOverride: formData.get("allowOverride") ?? false,
  });
  if (!parsed.success) return fail(undefined, parsed.error.flatten().fieldErrors);
  const d = parsed.data;

  const check = await ownedActiveMeter(userId, d.meterId, "simple");
  if ("error" in check) return fail(check.error);

  const prevRows = await db
    .select()
    .from(simpleMeterReadings)
    .where(
      and(
        eq(simpleMeterReadings.meterId, d.meterId),
        lt(simpleMeterReadings.billingMonth, d.billingMonth),
      ),
    )
    .orderBy(asc(simpleMeterReadings.billingMonth));
  const prev = prevRows[prevRows.length - 1];
  if (prev && !d.allowOverride && d.currentReading < Number(prev.currentReading)) {
    return fail(
      "Reading is below the previous month. Enable override for a meter replacement/rollover.",
    );
  }

  const values = {
    currentReading: String(d.currentReading),
    readingDate: d.readingDate,
    notes: d.notes || null,
  };

  const existing = await db
    .select({ id: simpleMeterReadings.id })
    .from(simpleMeterReadings)
    .where(
      and(
        eq(simpleMeterReadings.meterId, d.meterId),
        eq(simpleMeterReadings.billingMonth, d.billingMonth),
      ),
    )
    .limit(1);

  if (existing[0]) {
    await db
      .update(simpleMeterReadings)
      .set(values)
      .where(eq(simpleMeterReadings.id, existing[0].id));
  } else {
    await db
      .insert(simpleMeterReadings)
      .values({ meterId: d.meterId, billingMonth: d.billingMonth, ...values });
  }

  revalidateAll();
  return ok();
}

export async function deleteReading(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const { userId } = await requireUser();
  const meterType = formData.get("meterType");
  const id = String(formData.get("id") ?? "");
  const table = meterType === "green" ? greenMeterReadings : simpleMeterReadings;

  // Verify ownership through the reading's meter
  const rows = await db
    .select({ meterId: table.meterId })
    .from(table)
    .where(eq(table.id, id))
    .limit(1);
  if (!rows[0]) return fail("Not found");
  const owner = await db
    .select({ id: meters.id })
    .from(meters)
    .where(and(eq(meters.id, rows[0].meterId), eq(meters.userId, userId)))
    .limit(1);
  if (!owner[0]) return fail("Not found");

  await db.delete(table).where(eq(table.id, id));
  revalidateAll();
  return ok();
}
