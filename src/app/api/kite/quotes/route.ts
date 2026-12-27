import { NextRequest, NextResponse } from "next/server";
import { KITE_COOKIE, openKiteSession } from "@/lib/kite-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const apiKey = process.env.KITE_API_KEY;
  const session = openKiteSession(request.cookies.get(KITE_COOKIE)?.value || "");
  if (!apiKey || !session?.access_token) {
    return NextResponse.json({ error: "Connect Kite to load live quotes." }, { status: 401 });
  }
  const requested = request.nextUrl.searchParams.getAll("i");
  const instruments = (requested.length ? requested : [
    "NSE:NIFTY 50", "NSE:NIFTY BANK", "NSE:INDIA VIX", "BSE:SENSEX",
  ]).slice(0, 50);
  if (instruments.some((item) => !/^(NSE|BSE|NFO|MCX):[A-Z0-9 .&_-]{1,50}$/.test(item))) {
    return NextResponse.json({ error: "Invalid instrument key." }, { status: 400 });
  }
  try {
    const url = new URL("https://api.kite.trade/quote");
    instruments.forEach((item) => url.searchParams.append("i", item));
    const response = await fetch(url, {
      headers: { "X-Kite-Version": "3", Authorization: `token ${apiKey}:${session.access_token}` },
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok || result.status !== "success") {
      return NextResponse.json({ error: result.message || "Kite quote request failed." }, { status: response.status || 502 });
    }
    const quotes = instruments.map((key) => {
      const q = result.data?.[key];
      if (!q) return { key, unavailable: true };
      const close = Number(q.ohlc?.close || 0);
      const last = Number(q.last_price || 0);
      return {
        key, symbol: key.split(":")[1], exchange: key.split(":")[0],
        lastPrice: last, close, change: close ? last - close : null,
        changePct: close ? ((last - close) / close) * 100 : null,
        open: q.ohlc?.open ?? null, high: q.ohlc?.high ?? null, low: q.ohlc?.low ?? null,
        volume: q.volume ?? null, oi: q.oi ?? null, timestamp: q.timestamp ?? q.last_trade_time ?? null,
      };
    });
    return NextResponse.json({ quotes, source: "Kite Connect REST quote", fetchedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "Unable to reach Kite Connect. Retry shortly." }, { status: 502 });
  }
}
