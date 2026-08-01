import { NextRequest, NextResponse } from "next/server";
import { constantTimeEqual, SESSION_COOKIE } from "./lib/core/auth";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

// Single-user auth (§12): the NFC Shortcut opens /?k=<APP_TOKEN>. The token
// itself never touches the NFC tag — only the Shortcut injects it.
export function middleware(request: NextRequest) {
  const appToken = process.env.APP_TOKEN;
  if (!appToken) {
    return new NextResponse("Server misconfigured: APP_TOKEN is not set.", { status: 500 });
  }

  const url = request.nextUrl;
  const tokenFromQuery = url.searchParams.get("k");

  if (tokenFromQuery && constantTimeEqual(tokenFromQuery, appToken)) {
    const cleanUrl = url.clone();
    cleanUrl.searchParams.delete("k");
    const response = NextResponse.redirect(cleanUrl);
    response.cookies.set(SESSION_COOKIE, appToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
    return response;
  }

  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (sessionCookie && constantTimeEqual(sessionCookie, appToken)) {
    return NextResponse.next();
  }

  return new NextResponse("Unauthorized", { status: 401 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/health).*)"],
};
