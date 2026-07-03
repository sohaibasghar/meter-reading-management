"use server";

import { AuthError } from "next-auth";
import { eq } from "drizzle-orm";
import { hash } from "@node-rs/argon2";
import { db, users } from "@/lib/db";
import { registerSchema } from "@/lib/validation/auth";
import { signIn, signOut } from "@/lib/auth/config";
import { fail, type ActionResult } from "@/lib/action-result";

export async function register(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name") || undefined,
  });
  if (!parsed.success) {
    return fail(undefined, parsed.error.flatten().fieldErrors);
  }
  const { email, password, name } = parsed.data;

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing[0]) {
    // Generic message — avoid confirming which emails exist (FR-005)
    return fail("Could not create account. Try a different email.");
  }

  const passwordHash = await hash(password);
  await db.insert(users).values({ email, passwordHash, name: name || null });

  // Throws a redirect on success (propagates out of the action)
  await signIn("credentials", { email, password, redirectTo: "/" });
  return { ok: true };
}

export async function login(
  _prev: ActionResult | undefined,
  formData: FormData,
): Promise<ActionResult> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/",
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthError) {
      return fail("Invalid email or password.");
    }
    throw err; // redirect and other control-flow errors must propagate
  }
}

export async function logout(): Promise<void> {
  await signOut({ redirectTo: "/login" });
}
