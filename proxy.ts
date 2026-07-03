import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

// Optimistic, cookie-only route protection (Next 16 middleware rename → proxy).
// NOT the security boundary — authoritative checks live in lib/auth/dal.ts.
const publicRoutes = ["/login", "/register"];

export default async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const isPublic = publicRoutes.includes(path);

  // Auth.js JWT session cookie (name differs by http/https)
  const cookieStore = await cookies();
  const hasSession =
    !!cookieStore.get("authjs.session-token")?.value ||
    !!cookieStore.get("__Secure-authjs.session-token")?.value;

  if (!isPublic && !hasSession) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }
  if (isPublic && hasSession) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg$).*)"],
};
