import { NextResponse } from "next/server";
import { KITE_COOKIE } from "@/lib/kite-session";

export async function POST() {
  const response = NextResponse.json({ connected: false });
  response.cookies.set(KITE_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
