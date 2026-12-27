import { NextRequest, NextResponse } from "next/server";
import { KITE_COOKIE, openKiteSession } from "@/lib/kite-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseCsvLine(line: string) {
  return line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((part) => part.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"')) || [];
}
function dateInIndia(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.KITE_API_KEY;
  const session = openKiteSession(request.cookies.get(KITE_COOKIE)?.value || "");
  if (!apiKey || !session?.access_token) return NextResponse.json({ error: "Connect Kite to load historical candles." }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const exchange = (params.get("exchange") || "NSE").toUpperCase();
  const symbol = (params.get("symbol") || "NIFTY 50").toUpperCase().trim();
  const interval = params.get("interval") || "day";
  const days = Math.min(365, Math.max(1, Number(params.get("days") || 90)));
  if (!["NSE", "BSE", "MCX"].includes(exchange) || !["minute", "3minute", "5minute", "10minute", "15minute", "30minute", "60minute", "day"].includes(interval) || !/^[A-Z0-9 .&_-]{1,40}$/.test(symbol)) {
    return NextResponse.json({ error: "Unsupported symbol, exchange or interval." }, { status: 400 });
  }
  const headers = { "X-Kite-Version": "3", Authorization: `token ${apiKey}:${session.access_token}` };
  try {
    const masterRes = await fetch(`https://api.kite.trade/instruments/${exchange}`, { headers, cache: "no-store" });
    if (!masterRes.ok) throw new Error("Could not retrieve the Kite instrument master.");
    const rows = (await masterRes.text()).split(/\r?\n/);
    const instrument = rows.slice(1).map(parseCsvLine).find((row) => row[2]?.toUpperCase() === symbol && row[11]?.toUpperCase() === exchange && (!row[5] || row[5] >= dateInIndia(new Date())));
    if (!instrument?.[0]) return NextResponse.json({ error: `Instrument ${exchange}:${symbol} was not found in Kite's instrument master.` }, { status: 404 });
    const to = new Date();
    const from = new Date(to.getTime() - days * 86400000);
    const url = new URL(`https://api.kite.trade/instruments/historical/${instrument[0]}/${interval}`);
    url.searchParams.set("from", `${dateInIndia(from)} 09:00:00`);
    url.searchParams.set("to", `${dateInIndia(to)} 15:45:00`);
    const response = await fetch(url, { headers, cache: "no-store" });
    const result = await response.json();
    if (!response.ok || result.status !== "success") return NextResponse.json({ error: result.message || "Historical data request failed." }, { status: response.status || 502 });
    const candles = (result.data?.candles || []).map((c: (string | number | null)[]) => ({
      time: c[0], open: c[1], high: c[2], low: c[3], close: c[4], volume: c[5], oi: c[6] ?? null,
    }));
    return NextResponse.json({ symbol, exchange, interval, instrumentToken: instrument[0], lotSize: Number(instrument[8] || 1), candles, source: "Kite historical candles" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Historical data unavailable." }, { status: 502 });
  }
}
