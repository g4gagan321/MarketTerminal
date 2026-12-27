"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Quote = { key: string; symbol?: string; exchange?: string; lastPrice?: number; close?: number; change?: number | null; changePct?: number | null; open?: number; high?: number; low?: number; volume?: number; oi?: number; unavailable?: boolean };
type Candle = { time: string; open: number; high: number; low: number; close: number; volume?: number };
type Account = { connected: boolean; profile?: { user_name?: string; user_id?: string }; summary?: Record<string, number>; error?: string };
const instruments = ["NSE:NIFTY 50", "NSE:NIFTY BANK", "NSE:INDIA VIX", "BSE:SENSEX"];
const money = (v?: number | null) => v == null || !Number.isFinite(v) ? "—" : v.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const signed = (v?: number | null) => v == null ? "—" : `${v >= 0 ? "+" : ""}${v.toFixed(2)}`;

export default function Home() {
  const [connected, setConnected] = useState(false), [userName, setUserName] = useState("");
  const [quotes, setQuotes] = useState<Quote[]>([]), [candles, setCandles] = useState<Candle[]>([]);
  const [account, setAccount] = useState<Account | null>(null), [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(""), [updatedAt, setUpdatedAt] = useState("");
  const [period, setPeriod] = useState("5minute");

  const loadStatus = useCallback(async () => {
    try { const r = await fetch("/api/kite/status", { cache: "no-store" }); const d = await r.json(); setConnected(Boolean(d.connected)); setUserName(d.userName || d.userId || ""); }
    catch { setConnected(false); }
  }, []);
  const loadQuotes = useCallback(async () => {
    try {
      const p = new URLSearchParams(); instruments.forEach((i) => p.append("i", i));
      const r = await fetch(`/api/kite/quotes?${p}`, { cache: "no-store" }); const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not load quotes.");
      setQuotes(d.quotes || []); setUpdatedAt(d.fetchedAt || new Date().toISOString()); setMessage("");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Quote feed unavailable."); }
  }, []);
  const loadCandles = useCallback(async () => {
    try {
      const r = await fetch(`/api/kite/chart?symbol=NIFTY%2050&exchange=NSE&interval=${period}&days=5`, { cache: "no-store" });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Chart data unavailable."); setCandles(d.candles || []);
    } catch (e) { setCandles([]); setMessage(e instanceof Error ? e.message : "Chart data unavailable."); }
  }, [period]);
  const loadAccount = useCallback(async () => {
    setBusy(true);
    try { const r = await fetch("/api/kite/account", { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "Unable to load account."); setAccount(d); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Account data unavailable."); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => {
    // The async request updates React state only after its network response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadStatus();
  }, [loadStatus]);
  useEffect(() => {
    if (!connected) return;
    // These async requests update state after their network responses.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadQuotes(); void loadCandles();
    const timer = window.setInterval(() => { void loadQuotes(); }, 15000);
    return () => window.clearInterval(timer);
  }, [connected, loadQuotes, loadCandles]);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search), state = p.get("kite");
    const timer = window.setTimeout(() => {
      if (state === "connected") setMessage("Kite connected. Loading market data…");
      else if (state) setMessage("Kite connection: " + state.replaceAll("_", " ") + ". Check server configuration and retry.");
    }, 0);
    if (state) window.history.replaceState({}, "", "/");
    return () => window.clearTimeout(timer);
  }, []);
  const chartPoints = useMemo(() => {
    if (!candles.length) return "";
    const vals = candles.map((c) => c.close), min = Math.min(...vals), max = Math.max(...vals), range = max - min || 1;
    return vals.map((v, i) => `${i / Math.max(vals.length - 1, 1) * 1000},${190 - (v - min) / range * 165}`).join(" ");
  }, [candles]);
  async function disconnect() {
    await fetch("/api/kite/disconnect", { method: "POST" });
    setConnected(false); setQuotes([]); setCandles([]); setAccount(null); setUserName(""); setMessage("Kite session disconnected.");
  }

  return <main className="terminal">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">M</span><div><strong>MARKET<span>TERMINAL</span></strong><small>TRADING INTELLIGENCE</small></div></div><div className="side-label">WORKSPACE</div><nav><a className="active" href="#overview">◫　Overview</a><a href="#markets">⌁　Markets</a><a href="#options">◇　Options analytics</a><a href="#portfolio">▤　Portfolio risk</a><a href="#research">⌕　Research lab</a></nav><div className="sidebar-foot">READ-ONLY MODE<br/><span>No orders are placed by this app.</span></div></aside>
    <section className="main-area"><header className="topbar"><div>Workspace　/　Overview</div><div className="top-status"><i className={connected ? "dot good" : "dot"}/>{connected ? "KITE CONNECTED" : "MARKET FEED OFFLINE"}<span className="avatar">G</span></div></header>
      <div className="content" id="overview"><div className="page-heading"><div><div className="eyebrow">YOUR MARKET COMMAND CENTRE</div><h1>Market overview</h1><p>One workspace for price action, positioning, portfolio risk and research.</p></div><div className="connection-actions">{connected ? <button className="button secondary" onClick={disconnect}>Disconnect Kite</button> : <a className="button primary" href="/api/kite/login">Connect Kite</a>}</div></div>
        {message && <div className="notice">{message}</div>}
        <section className="quote-grid" id="markets">{instruments.map((key) => { const q = quotes.find((x) => x.key === key); return <article className="panel quote-card" key={key}><div className="quote-top"><span>{key.split(":")[1]}</span><b>{key.split(":")[0]}</b></div><div className="quote-price">{q?.lastPrice != null ? money(q.lastPrice) : "—"}</div><div className={q?.change != null && q.change >= 0 ? "positive" : q?.change != null ? "negative" : "muted"}>{q?.change != null ? `${signed(q.change)} (${signed(q.changePct)}%)` : connected ? (q?.unavailable ? "Instrument unavailable" : "Loading quote…") : "Awaiting Kite connection"}</div><div className="quote-foot">OPEN {money(q?.open)}　 HIGH {money(q?.high)}　 LOW {money(q?.low)}</div></article>; })}</section>
        <section className="primary-grid"><article className="panel chart-panel"><div className="panel-heading"><div><div className="eyebrow">PRICE ACTION</div><h2>NIFTY 50 · Historical candles</h2></div><div className="periods">{["5minute","15minute","60minute","day"].map((p) => <button key={p} className={period === p ? "selected" : ""} onClick={() => setPeriod(p)}>{p === "day" ? "1D" : p.replace("minute","m")}</button>)}</div></div><div className="chart-wrap">{chartPoints ? <svg viewBox="0 0 1000 220" preserveAspectRatio="none"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#40c8bd" stopOpacity=".22"/><stop offset="100%" stopColor="#40c8bd" stopOpacity="0"/></linearGradient></defs><polygon points={`0,220 ${chartPoints} 1000,220`} fill="url(#area)"/><polyline points={chartPoints} fill="none" stroke="#43c8bd" strokeWidth="3" vectorEffect="non-scaling-stroke"/></svg> : <div className="empty-chart"><span>⌁</span><strong>{connected ? "Waiting for historical data" : "Connect Kite to load candles"}</strong><small>Verified historical prices will appear here.</small></div>}</div><div className="chart-footer"><span>{candles.length} candles loaded</span><span>{candles.length ? `Last close: ${money(candles[candles.length - 1].close)}` : "No chart data"}</span></div></article>
          <article className="panel health-panel"><div className="eyebrow">SYSTEM STATUS</div><h2>Data health</h2><div className="health-row"><span><i className={connected ? "dot good" : "dot"}/>Kite authentication</span><b>{connected ? "Connected" : "Not linked"}</b></div><div className="health-row"><span><i className="dot"/>Market WebSocket</span><b>Not configured</b></div><div className="health-row"><span><i className={candles.length ? "dot good" : "dot"}/>Historical candles</span><b>{candles.length ? "Loaded" : "Not loaded"}</b></div><div className="health-row"><span><i className="dot"/>Instrument master</span><b>On-demand lookup</b></div><div className="health-row"><span><i className="dot"/>Database</span><b>Not configured</b></div><div className="health-note">REST quote snapshots refresh every 15 seconds while connected. This is not a streaming WebSocket feed.</div>{updatedAt && <small className="last-updated">Last quote refresh: {new Date(updatedAt).toLocaleTimeString("en-IN")}</small>}</article></section>
        <section className="secondary-grid"><article className="panel options-panel" id="options"><div className="eyebrow">DERIVATIVES</div><h2>Options workspace</h2><div className="empty-state"><span>◇</span><strong>Option chain not connected</strong><small>Option chain, OI, IV and Greeks are the next integration stage.</small></div><div className="metric-row">{["OPEN INTEREST","IV & SKEW","GREEKS","EXPECTED MOVE"].map((x) => <div key={x}><small>{x}</small><b>—</b></div>)}</div></article>
          <article className="panel portfolio-panel" id="portfolio"><div className="eyebrow">RISK MANAGEMENT</div><div className="panel-heading"><h2>Portfolio snapshot</h2><button className="button secondary small" disabled={!connected || busy} onClick={loadAccount}>{busy ? "Loading…" : "Load account"}</button></div>{account?.connected ? <><div className="account-name">{account.profile?.user_name || account.profile?.user_id || userName || "Kite account"}</div><div className="metric-row account-metrics">{[["HOLDINGS VALUE",`₹${money(account.summary?.holdingMarketValue)}`],["HOLDINGS P&L",`₹${money(account.summary?.holdingsPnl)}`],["POSITIONS P&L",`₹${money(account.summary?.positionsPnl)}`],["AVAILABLE FUNDS",`₹${money(account.summary?.availableFunds)}`]].map(([k,v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}</div><p className="muted">{account.summary?.holdingsCount ?? 0} holdings · {account.summary?.openPositions ?? 0} open positions · read-only</p></> : <><div className="portfolio-empty"><strong>—</strong><span>{connected ? "Load authenticated holdings and positions." : "Awaiting authenticated positions"}</span></div><div className="metric-row">{["NET DELTA","NET THETA","NET VEGA","NET GAMMA"].map((x) => <div key={x}><small>{x}</small><b>—</b></div>)}</div></>}</article></section>
        <section className="panel research-panel" id="research"><div className="eyebrow">RESEARCH & VALIDATION</div><h2>Research lab</h2><p>Existing NSE screener and options backtests remain separate research assets. They are not yet wired into this interface.</p><div className="research-tags"><span>Market breadth · Pending</span><span>Options research · Pending</span><span>Backtest validation · Pending</span></div></section>
        <footer>MARKETTERMINAL · DATA PROVIDED BY KITE CONNECT · ANALYTICAL TOOL · NO ORDER EXECUTION</footer>
      </div></section></main>;
}
