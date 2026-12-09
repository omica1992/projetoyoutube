import { NextRequest, NextResponse } from "next/server";

const PUBLIC_PREFIXES = ["/_next", "/app", "/cartoon-engine", "/favicon.ico", "/login", "/api/auth"];

export function middleware(req: NextRequest) {
  const expected = process.env.STUDIO_PASSWORD || "";
  if (!expected) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/") || pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get("studio_auth")?.value;
  if (cookie === expected) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const url = req.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
