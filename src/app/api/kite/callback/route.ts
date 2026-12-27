import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { KITE_COOKIE, sealKiteSession } from "@/lib/kite-session";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const requestToken = searchParams.get("request_token");
  if (searchParams.get("status") !== "success" || !requestToken) {
    return NextResponse.redirect(new URL("/?kite=login_failed", origin));
  }
  const apiKey = process.env.KITE_API_KEY;
  const apiSecret = process.env.KITE_API_SECRET;
  if (!apiKey || !apiSecret) {
    return NextResponse.redirect(new URL("/?kite=server_setup_needed", origin));
  }
  try {
    const checksum = createHash("sha256").update(apiKey + requestToken + apiSecret).digest("hex");
    const body = new URLSearchParams({ api_key: apiKey, request_token: requestToken, checksum });
    const response = await fetch("https://api.kite.trade/session/token", {
      method: "POST",
      headers: { "X-Kite-Version": "3", "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || result.status !== "success" || !result.data?.access_token) {
      return NextResponse.redirect(new URL("/?kite=exchange_failed", origin));
    }
    const data = result.data;
    const next = NextResponse.redirect(new URL("/?kite=connected", origin));
    next.cookies.set(KITE_COOKIE, sealKiteSession({
      access_token: data.access_token,
      user_id: data.user_id,
      user_name: data.user_name,
    }), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return next;
  } catch {
    return NextResponse.redirect(new URL("/?kite=exchange_failed", origin));
  }
}
