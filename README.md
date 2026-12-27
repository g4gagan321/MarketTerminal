# MarketTerminal

A read-only trading intelligence workspace built with Next.js 16 and Zerodha Kite Connect. It does not place orders.

## Current implementation

- Kite login redirect and request-token callback.
- AES-256-GCM encrypted, HTTP-only session cookie.
- Session status and disconnect endpoints.
- REST quote snapshots for NIFTY 50, NIFTY BANK, INDIA VIX and SENSEX (15-second browser refresh while connected).
- On-demand NIFTY 50 historical candles.
- Read-only profile, holdings, positions and margin summary.
- Responsive dashboard with explicit feed health and pending-feature states.

## Server environment variables

Configure only in local `.env.local` or Vercel Project Settings. Never commit secrets.

- `KITE_API_KEY`
- `KITE_API_SECRET`
- `KITE_SESSION_SECRET` — recommended, random secret of at least 32 characters. If omitted, the API secret is used as the encryption-key source.

Register this redirect URL in the Kite developer console:

- Local: `http://localhost:3000/api/kite/callback`
- Production: `https://YOUR-DOMAIN/api/kite/callback`

The registered callback must exactly match the URL used by Kite.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Important limitations

- Quotes use REST polling, not Kite WebSocket streaming. Refreshing every 15 seconds is not tick-level data.
- Option chain, IV/Greeks analytics, unified broker aggregation, database persistence, backtesting UI and AI interpretation are not implemented yet.
- Historical candles are fetched on demand, not persisted.
- The app is read-only; there are no order-placement endpoints.
- Index availability depends on the instrument names exposed by the current Kite instrument master/account.

## Validate

Run `npm run lint` and `npm run build`. Test the OAuth flow locally before deploying. Vercel requires the three environment variables and the production callback URL.
