import { NextRequest, NextResponse } from "next/server";
import { KITE_COOKIE, openKiteSession } from "@/lib/kite-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = openKiteSession(request.cookies.get(KITE_COOKIE)?.value || "");
  return NextResponse.json({
    connected: Boolean(session?.access_token),
    userId: session?.user_id || null,
    userName: session?.user_name || null,
  }, { headers: { "Cache-Control": "no-store" } });
}
