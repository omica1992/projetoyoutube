import { NextRequest, NextResponse } from "next/server";
import { getSecretEnv } from "@/lib/env";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const expected = getSecretEnv("STUDIO_PASSWORD");
  if (!expected) {
    return NextResponse.json({ ok: true, gate: false });
  }

  const body = (await req.json().catch(() => ({}))) as { password?: string };
  if ((body.password || "") !== expected) {
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, gate: true });
  res.cookies.set("studio_auth", expected, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
