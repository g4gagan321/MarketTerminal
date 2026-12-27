import { NextRequest, NextResponse } from "next/server";
import { KITE_COOKIE, openKiteSession } from "@/lib/kite-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function kiteGet(path: string, apiKey: string, accessToken: string) {
  const response = await fetch(`https://api.kite.trade${path}`, {
    headers: { "X-Kite-Version": "3", Authorization: `token ${apiKey}:${accessToken}` },
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok || result.status !== "success") throw new Error(result.message || "Kite request failed.");
  return result.data;
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.KITE_API_KEY;
  const session = openKiteSession(request.cookies.get(KITE_COOKIE)?.value || "");
  if (!apiKey || !session?.access_token) return NextResponse.json({ connected: false }, { status: 401 });
  try {
    const [profile, holdings, positions, margins] = await Promise.all([
      kiteGet("/user/profile", apiKey, session.access_token),
      kiteGet("/portfolio/holdings", apiKey, session.access_token),
      kiteGet("/portfolio/positions", apiKey, session.access_token),
      kiteGet("/user/margins", apiKey, session.access_token),
    ]);
    const netPositions = Array.isArray(positions?.net) ? positions.net : [];
    const qty = (item: Record<string, unknown>) => Number(item.quantity || 0) + Number(item.t1_quantity || 0);
    const holdingsPnl = holdings.reduce((sum: number, item: Record<string, unknown>) => sum + Number(item.pnl || 0), 0);
    const positionsPnl = netPositions.reduce((sum: number, item: Record<string, unknown>) => sum + Number(item.pnl || 0), 0);
    return NextResponse.json({
      connected: true, profile, holdings, positions: netPositions,
      summary: {
        holdingsCount: holdings.length,
        holdingMarketValue: holdings.reduce((sum: number, item: Record<string, unknown>) => sum + Number(item.last_price || 0) * qty(item), 0),
        holdingInvestedValue: holdings.reduce((sum: number, item: Record<string, unknown>) => sum + Number(item.average_price || 0) * qty(item), 0),
        holdingsPnl, positionsPnl,
        openPositions: netPositions.filter((item: Record<string, unknown>) => Number(item.quantity || 0) !== 0).length,
        availableFunds: Number(margins?.equity?.available?.live_balance ?? margins?.equity?.available?.cash ?? 0),
        utilisedMargin: Number(margins?.equity?.utilised?.debits ?? 0),
      },
      readOnly: true, fetchedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ connected: false, error: "Kite session may have expired. Reconnect and retry." }, { status: 502 });
  }
}
