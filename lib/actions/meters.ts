"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, meters } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { meterSchema } from "@/lib/validation/readings";
import { fail, ok, type ActionResult } from "@/lib/action-result";

const updateMeterSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(255),
  meterNumber: z.string().trim().max(100).optional().or(z.literal("")),
});

export async function createMeter(
  _prev: ActionResult<{ id: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ id: string }>> {
  const { userId } = await requireUser();
  const parsed = meterSchema.safeParse({
    name: formData.get("name"),
    type: formData.get("type"),
    meterNumber: formData.get("meterNumber") || undefined,
    installationDate: formData.get("installationDate") || undefined,
  });
  if (!parsed.success) return fail(undefined, parsed.error.flatten().fieldErrors);
  const d = parsed.data;

  const inserted = await db
    .insert(meters)
    .values({
      userId,
      name: d.name,
      type: d.type,
      meterNumber: d.meterNumber || null,
      installationDate: d.installationDate || null,
    })
    .returning({ id: meters.id });

  revalidatePath("/meters");
  revalidatePath("/");
  return ok({ id: inserted[0].id });
}

export async function updateMeter(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const { userId } = await requireUser();
  const id = String(formData.get("id") ?? "");
  // `type` is intentionally not editable.
  const parsed = updateMeterSchema.safeParse({
    name: formData.get("name"),
    meterNumber: formData.get("meterNumber") || undefined,
  });
  if (!parsed.success) return fail(undefined, parsed.error.flatten().fieldErrors);

  const existing = await db
    .select()
    .from(meters)
    .where(and(eq(meters.id, id), eq(meters.userId, userId)))
    .limit(1);
  if (!existing[0]) return fail("Not found");

  await db
    .update(meters)
    .set({
      name: parsed.data.name,
      meterNumber: parsed.data.meterNumber || null,
      isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    })
    .where(and(eq(meters.id, id), eq(meters.userId, userId)));

  revalidatePath("/meters");
  revalidatePath("/");
  return ok();
}

export async function deactivateMeter(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const { userId } = await requireUser();
  const id = String(formData.get("id") ?? "");

  const existing = await db
    .select({ id: meters.id })
    .from(meters)
    .where(and(eq(meters.id, id), eq(meters.userId, userId)))
    .limit(1);
  if (!existing[0]) return fail("Not found");

  await db
    .update(meters)
    .set({ isActive: false })
    .where(and(eq(meters.id, id), eq(meters.userId, userId)));

  revalidatePath("/meters");
  revalidatePath("/");
  return ok();
}
