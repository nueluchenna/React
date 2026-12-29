# Is It Worth It (`worth it`)

A mobile-first Next.js App Router PWA for instant in-store price checks comparing **new retail** (Google Shopping, Idealo) vs. **secondhand marketplaces** (eBay, Vinted, Kleinanzeigen) with progressive SSE streaming, landed-cost filtering, and built-in analytics.

## Features

- **4-Stage Streaming Pipeline (`POST /api/check`)**
  1. **Product Identification:** Snap a photo, scan a barcode/EAN, or type a vague description (Gemini 2.5 Flash in live mode, realistic catalog in demo mode).
  2. **Parallel Marketplace Fetching:** Queries new retail and secondhand sources concurrently with a **15-minute TTL cache** (`src/lib/cache.ts`).
  3. **True Cheapest Filter (`src/lib/pipeline/filter.ts`):** Strips accessories/empty boxes, flags `"1 € VB"` placeholders and `<25% RRP` anomalies/replicas, filters by your saved EU shoe/clothing size, and normalizes total landed cost (including Vinted's `5% + €0.70` buyer protection fee).
  4. **In-Store Verdict & Deep Links:** Instant **Walk Away / Solid Deal / Fair Price** verdict + always-available pre-filtered deep links to Vinted, Kleinanzeigen, eBay, Idealo, and Google Shopping.
- **Live Camera Barcode / EAN Scanner:** Uses the browser `BarcodeDetector` API with an inline manual fallback.
- **Full Analytics & Observability:**
  - **Vercel Web Analytics & Speed Insights** (`@vercel/analytics`, `@vercel/speed-insights`) with custom client events (`price_check_started`, `verdict_received`, `listing_clicked`, `deeplink_clicked`, `barcode_scanned`, `profile_updated`).
  - **Vercel Custom Metrics** (`@vercel/functions` `metric()`) emitting `price_check.completed`, `price_check.duration_ms`, `price_check.source_fetch`, and `price_check.source_duration_ms`.
  - **In-App Analytics & Savings Dashboard (`/analytics`):** Tracks total savings found, verdict distribution, average latency, marketplace click-throughs, server cache hits, and live provider status (`GET /api/status`).

## Local Development

```bash
npm install --legacy-peer-deps
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app works immediately in **Demo Mode** with zero API keys.

## Enabling Live APIs (Hybrid or Full Live Mode)

Copy `.env.example` to `.env.local` and add any combination of keys—the adapter registry (`src/lib/adapters/registry.ts`) automatically upgrades each configured provider to live mode while keeping unconfigured ones on mock/deep-link fallback:

- `GEMINI_API_KEY` — Gemini 2.5 Flash vision & entity resolution
- `EBAY_CLIENT_ID` + `EBAY_CLIENT_SECRET` — Official eBay Browse API (free tier)
- `SERPER_API_KEY` — Serper.dev for Google Shopping + `site:idealo.de` / `site:vinted.*` / `site:kleinanzeigen.de`

## Testing & Build

```bash
npm test
npx tsc --noEmit
npm run build
```

## Deploying to Vercel

Deploy the `is-it-worth-it` directory as a Vercel Next.js project (`vercel.json` configures the 30s streaming timeout on `/api/check`). Once deployed:

- Enable **Web Analytics** and **Speed Insights** in your Vercel project dashboard.
- Query server-side Custom Metrics with:
  ```bash
  vc metrics schema
  vc metrics price_check.completed --aggregation sum --group-by verdict --since 24h
  vc metrics price_check.duration_ms --aggregation p95 --since 24h
  ```
