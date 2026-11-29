import { NextResponse, type NextRequest } from "next/server";

/**
 * Picks the mobile or desktop page set for the same URL.  /payroll → /m/payroll (phone) or /d/payroll (computer).
 * A user can override with the `ease_view` cookie (set by the "Switch view" link).
 * This is only routing and an optimistic sign-in check; real authorization happens in the API.
 */
const PUBLIC = ["/login", "/accept-invite", "/forgot-password"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!req.cookies.has("ease_session") && !PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  if (PUBLIC.some((p) => pathname.startsWith(p))) return NextResponse.next();

  const override = req.cookies.get("ease_view")?.value;
  const ua = req.headers.get("user-agent") ?? "";
  const mobileHint = req.headers.get("sec-ch-ua-mobile");
  const isMobile =
    override === "mobile" || (override !== "desktop" && (mobileHint === "?1" || /iPhone|Android.+Mobile|Mobile/i.test(ua)));

  const url = req.nextUrl.clone();
  url.pathname = `/${isMobile ? "m" : "d"}${pathname === "/" ? "" : pathname}`;
  const res = NextResponse.rewrite(url);
  res.headers.set("Vary", "Cookie, Sec-CH-UA-Mobile");
  res.headers.set("Accept-CH", "Sec-CH-UA-Mobile");
  return res;
}

export const config = {
  // Skip the API, Next internals, the admin portal and any file with an extension.
  matcher: ["/((?!api|_next|admin|favicon.ico|.*\\..*).*)"],
};
