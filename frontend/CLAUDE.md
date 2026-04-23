# CLAUDE.md — Frontend

Context for Claude Code sessions rooted in `frontend/`. For deeper background see `../ASSIGNMENT.md` and `../TODO.md` (authoritative for tech choices, normalization rules, and phase breakdown).

## Project overview

React SPA for **Deal Intake Explorer** — imports messy commercial real-estate deal data, normalizes it, stores it in Postgres via a FastAPI backend, and exposes it through three screens: import, explore, and per-city market summary. The product thesis: data quality is a first-class surface, so every import returns a structured report (imported / skipped / per-row errors) rather than silently dropping bad rows.

Backend: FastAPI at `http://localhost:8000` (stub today; see `../backend/` and `../TODO.md` phases 1–7).

## Tech stack (locked — do not substitute)

- **React 19** + **TypeScript** + **Vite 8**
- **Package manager: `bun`** — not npm, not yarn, not pnpm. `bun.lock` is the source of truth.
- **Router:** `react-router-dom` (install when Phase 8 starts)
- **Styling:** **CSS Modules** — not Tailwind, not MUI, not styled-components, not any CSS-in-JS runtime
- **HTTP:** native **`fetch`** via a thin wrapper at `src/api/client.ts` — not axios
- **State:** React built-ins (`useState`, `useReducer`, context if needed). No Redux/Zustand/Jotai/Recoil until a concrete need appears.
- **No UI component library.** Build what you need; keep it minimal.

## Commands

```bash
bun install            # first time / after dependency changes
bun run dev            # vite dev server
bun run build          # tsc -b && vite build
bun run lint           # eslint .
bun run preview        # preview production build
```

Backend URL is configured via `VITE_API_BASE_URL` (e.g. `http://localhost:8000`). Read it in `src/api/client.ts`; don't hardcode URLs in components.

Optional `VITE_API_KEY`: when set, the client sends `X-API-Key` on every request. Must match the backend's `API_KEY` env var. Unset = no header (fine for local dev where backend auth is also off). Note: this is a **public token** — it's inlined into the production bundle by Vite. Treat it as "keep casual scrapers out," not as per-user auth.

## Backend API contracts

All three endpoints are currently specified in `../TODO.md` (phases 4–6) and not yet implemented. When they come online, these are the shapes:

### `POST /deals/import`

Body: raw JSON array of deal objects (loosely typed — users paste whatever they have).

Response:
```ts
type ImportReport = {
  imported: number;
  skipped_duplicate: number;
  invalid: Array<{
    index: number;        // position in the input array
    tenant: string;       // best-effort tenant label for display
    errors: string[];     // one or more error codes (below)
  }>;
};
```

Row error codes:
- `size_unparseable`
- `rent_unparseable`
- `address_unparseable`
- `address_missing`
- `start_date_invalid`
- `term_months_invalid`
- `skipped_duplicate_in_batch`
- `skipped_duplicate_existing`

Note: `rent_unparseable` is **not** a hard reject — the row still imports, just flagged. Other error codes reject the row.

### `GET /deals`

Query params:
- Filters: `city`, `state`, `min_sqft`, `max_sqft`, `min_rent_psf`, `max_rent_psf`, `lease_type` (`NNN` | `GROSS` | `MODIFIED` | `UNKNOWN`), `search` (ilike across tenant name + address fields)
- Sort: `sort` (`rent_psf` | `size_sqft` | `created_at`), `order` (`asc` | `desc`)
- Pagination: `page` (1-based, default 1), `page_size` (default 25, max 100)

Response:
```ts
type DealsPage = {
  items: Deal[];
  total: number;
  page: number;
  page_size: number;
};
```

### `GET /analytics/market-summary`

Query params: `city` (**required**), `state` (**required**), `min_sqft`, `max_sqft`.

Response:
```ts
type MarketSummary = {
  deal_count: number;
  avg_rent_psf: number | null;     // coerced at the API boundary (api/analytics.ts)
  median_rent_psf: number | null;
  lease_type_breakdown: {
    NNN: number;
    GROSS: number;
    MODIFIED: number;
    UNKNOWN: number;
  };
};
```

## Data types

```ts
// LEASE_TYPES is the single source of truth; LeaseType is derived from it.
// Add a value to the tuple and every consumer (filter dropdown, URL validation,
// breakdown iteration, exhaustiveness checks) picks it up.
export const LEASE_TYPES = ['NNN', 'GROSS', 'MODIFIED', 'UNKNOWN'] as const;
type LeaseType = typeof LEASE_TYPES[number];

type Deal = {
  id: number;
  tenant_name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  size_sqft: number | null;
  rent_psf: number | null;       // coerced at the API boundary (api/deals.ts); backend wires Decimal as string
  lease_type: LeaseType;
  start_date: string;            // YYYY-MM-DD
  term_months: number;
  source: string;
  created_at: string;            // ISO timestamp
  is_outlier: boolean;           // z-score > 2 within (city,state), n≥5, stddev>0
};
```

### Raw input shape (import page)

Users paste an array of objects shaped like this — intentionally messy. Don't try to validate client-side; send as-is and trust the backend report.

```jsonc
// from ../raw_deals.json — two records, same deal, different formatting:
{ "tenant": "Acme Logistics", "address": "1200 NW 7th Ave, Miami, FL 33136",
  "size": "10,000", "rent": "$34/SF", "lease_type": "triple net",
  "start_date": "2024-02-01", "term_months": 60, "source": "broker-email" }

{ "tenant": "Acme Logistics", "address": "1200 NW 7th Ave, Miami, FL 33136",
  "size": 10000, "rent": "34", "lease_type": "NNN",
  "start_date": "2024-02-01", "term_months": "60", "source": "csv-import" }
```

`size` may be a number or a comma-formatted string. `rent` may be `"$34/SF"`, `"34"`, `"$2,833/mo"`, or missing. `lease_type` may be `"triple net"`, `"NNN"`, `"gross"`, `"mod gross"`, etc. The backend normalizes all of it.

## Screens to build

Build a React application with the following screens:

### 1. Import Page

- Paste or upload raw JSON deal data
- Trigger the `/deals/import` endpoint
- Display:
  - Imported vs skipped counts
  - Any row-level errors returned by the API

### 2. Deals Explorer

- Table view displaying deals with columns such as:
  - Tenant
  - Address / City / State
  - Size (sqft)
  - Rent ($/SF)
  - Lease type
  - Start date
  - Source
- Filters:
  - City / State
  - Sqft min / max
  - Rent min / max
  - Lease type
  - Free-text search
- Additional notes:
  - Pagination and sorting should be supported
  - Clicking a row may open a detail view (modal, drawer, or page) — optional
  - Syncing filters to URL query params is nice-to-have, not required

### 3. Market Summary Page

- Select a city/state
- Display summary stats from `/analytics/market-summary`
- Charts are optional — clean stat cards or simple layout is sufficient

### UX expectations

- Clear loading and error states
- Reasonable component organization
- Avoid single massive component files

## Suggested `src/` layout

```
src/
  api/
    client.ts         # fetch wrapper; reads VITE_API_BASE_URL; typed errors
    deals.ts          # importDeals, listDeals, getDeal?
    analytics.ts      # getMarketSummary
  components/         # reusable UI pieces (Table, Filters, StatCard, etc.)
  pages/
    ImportPage.tsx
    DealsExplorerPage.tsx
    MarketSummaryPage.tsx
  hooks/              # only when a hook has 2+ call sites
  types/
    deals.ts          # Deal, LeaseType, API response types
  App.tsx             # router + layout shell
  main.tsx            # entry
```

Keep components small. If a file tops ~200 lines, split it. No barrel (`index.ts`) files unless they earn their keep.

## What NOT to do

- Don't add axios, Tailwind, MUI, shadcn, or any CSS-in-JS runtime.
- Don't reach for Redux/Zustand/etc. until local state genuinely becomes painful.
- Don't validate raw import JSON client-side — the backend is the source of truth for what's valid; front-loading validation hides bugs.
- Don't build URL-synced filters, a row-detail view, or charts before the three screens work end-to-end. They're marked optional for a reason.
- Don't hardcode `http://localhost:8000` — always go through `VITE_API_BASE_URL`.
- Don't invent fields not present in the backend response.

## Delivery preference

Ship incrementally: one screen working end-to-end before starting the next. Order that makes sense given API dependencies: Import → Deals Explorer → Market Summary (each depends on data from the previous). Each screen should be independently demoable before moving on.
