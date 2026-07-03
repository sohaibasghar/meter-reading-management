import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "./config";

/**
 * Authoritative session check. Every query and server action calls this first.
 * Redirects unauthenticated callers to /login (never returns for them).
 * Cached per render pass so repeated calls hit the session once.
 */
export const requireUser = cache(async (): Promise<{ userId: string }> => {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/login");
  return { userId };
});

/** Safe current-user fields for nav/display, or null. Never exposes the hash. */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    email: session.user.email ?? "",
    name: session.user.name ?? null,
  };
});
