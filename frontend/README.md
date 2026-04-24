# Deal Intake & Explorer — Frontend

React 19 + Vite + TypeScript SPA that consumes the backend API. Three screens: import raw deal JSON, explore the normalized deals, and summarize a market slice.

---

## Setup

Two supported paths: **Docker Compose** (with the full stack) or **local dev** (frontend only, pointing at a running backend).

### Option A — Docker Compose (recommended)

From the repo root:

```bash
make up           # starts db + backend + frontend
open http://localhost:5173
```

The frontend container runs `bun run dev --host 0.0.0.0` with hot module reload. Source is bind-mounted, so edits reload live. `node_modules` lives in a named volume so the host directory isn't clobbered.

### Option B — Local dev (frontend only)

Requires the backend reachable at `http://localhost:8000`. Start the backend with `make up` from the repo root (or follow `backend/README.md` for a manual venv setup), then:

```bash
cd frontend
bun install
bun run dev           # http://localhost:5173
```

Environment variables (all optional, sensible defaults):

| Var                   | Default                   | When to set                                         |
|-----------------------|---------------------------|-----------------------------------------------------|
| `VITE_API_BASE_URL`   | `http://localhost:8000`   | Backend on a different host / port.                 |
| `VITE_API_KEY`        | unset                     | Backend was started with `API_KEY` set (auth on).   |

### Running tests

```bash
cd frontend
bun run test           # vitest run — 118 tests
bun run lint           # eslint
bun run build          # tsc -b && vite build
```

Tests live in `frontend/tests/` mirroring the `src/` tree. Vitest `include` is `tests/**/*.test.{ts,tsx}`. Node environment by default. Tests that need the DOM opt in via `// @vitest-environment jsdom` at the top of the file so the majority of pure-function tests stay lean.

---

## Architecture

Atomic design for components, a thin fetch-based API client, and hooks for anything stateful across the screens.

```
┌───────────────────────────────────────────────────────────────┐
│ pages/           route-level (Import / Explorer / Market)     │
└────────────┬──────────────────────────────────────────────────┘
             ▼
┌───────────────────────────────────────────────────────────────┐
│ components/                                                   │
│   atoms/       OutlierBadge, Spinner                          │
│   molecules/   Combobox, FormField, StatCard, ErrorBanner     │
│   organisms/   NavLayout, FilterBar, DealsTable, DealDrawer,  │
│                CityStateForm, Pagination, JsonInput,          │
│                ImportResults, LeaseTypeBreakdown              │
│   ui/          shadcn primitives (button, sheet, select, ...) │
└────────────┬──────────────────────────────────────────────────┘
             ▼
┌───────────────────────────────────────────────────────────────┐
│ hooks/   useDebounced, useDealsUrlState                       │
│ lib/     dealsFormat, cityStateForm, toast, utils             │
│ api/     client (fetch wrapper), deals, analytics, coerce     │
│ types/   deals, dealsExplorer                                 │
└────────────┬──────────────────────────────────────────────────┘
             ▼
         backend :8000
```

### Screens

| Route      | Screen          | What it does                                                                                                           |
|------------|-----------------|------------------------------------------------------------------------------------------------------------------------|
| `/`        | Import          | Paste JSON or upload a `.json` file. Submit → `POST /deals/import`. Panel shows imported / skipped / invalid counts plus a per-row error table (index + tenant + codes). |
| `/deals`   | Deals Explorer  | Filterable table (city, state, sqft + rent ranges, lease type, free-text search), sortable columns, paginated. Row click opens a side drawer with full detail. Filter state syncs to URL query params. |
| `/market`  | Market Summary  | Cascading state → city combobox. On submit, shows stat cards (deal count, avg + median rent PSF, dominant lease type) and a lease-type breakdown with percentage bars. |

### Key patterns

- **Wire-shape coercion at the API boundary.** Backend serializes `Numeric` as Decimal-as-string (Pydantic v2 default). `src/api/coerce.ts` converts every rent field to `number | null` at the client boundary, so components never see strings. Covered exhaustively by `tests/api/coerce.test.ts` (NaN, Infinity, object shapes, empty strings, etc.).
- **Request-id race guards.** Pages that fetch on user action (`DealsExplorerPage`, `MarketSummaryPage`) use a monotonic `requestIdRef` counter. If the user changes filters mid-fetch, the stale response is dropped on arrival and only the latest request commits to state.
- **URL-synced filter state.** `useDealsUrlState` reads and writes filters + sort + pagination through `useSearchParams`. Reset clears the URL. Refresh and browser back are lossless.
- **Debouncing.** `useDebounced` is a tiny hook used in `FilterBar` to avoid a request per keystroke (300 ms).
- **Typed error classes.** `ApiError` carries HTTP status + message + raw body. `NetworkError` carries an optional `cause`. Everything else reaching `.catch` is routed through `ErrorBanner` with a generic message.

### Styling

- **Tailwind v4** via the official Vite plugin. Theme tokens live in `src/index.css` under `@theme inline`. No per-component CSS files.
- **shadcn/ui** primitives generated into `src/components/ui/`. Config: `components.json`.
- **lucide-react** for icons.
- **Sonner** for toasts (mounted in `NavLayout`). Validation errors surface via `toastValidationError` from `src/lib/toast.ts`.
- Dark mode follows `prefers-color-scheme` — no manual toggle.

---

## Key tradeoffs

- **Atomic design over feature folders.** For three screens, atoms / molecules / organisms is clearer than feature-sharding. At larger scale, feature folders win.
- **No state library.** `useState` plus two custom hooks (`useDebounced`, `useDealsUrlState`) covers every case here. Redux / Zustand / Jotai would be overkill.
- **fetch wrapper, not axios.** `src/api/client.ts` is small: `buildQuery`, `ApiError`, `NetworkError`, and `request<T>`. Smaller bundle, no dependency.
- **Tests in `tests/`, not co-located.** The tree mirrors `src/` so a reviewer sees source and tests as separate concerns. All source imports use the `@/` alias — no fragile `../../` paths.
- **CSS Modules would fight Tailwind v4.** Tailwind utilities + a handful of component-level classes from shadcn covers the whole UI.

---

## What I would do next

- Analytics charts on the Market Summary page (recharts or equivalent) — deals over time, rent PSF distribution.
- Column picker on the Explorer — hide / reorder columns and persist the choice to URL.
- CSV export of the filtered deals.
- Keyboard shortcuts (`/` to focus search, `j` / `k` to move rows, `Enter` to open drawer).
- Accessibility pass with axe-core in CI.
- Mobile layout. Desktop-first today; the Explorer table is cramped below ~768 px.

---

## Repo layout

```
frontend/
  package.json, vite.config.ts, tsconfig.app.json, eslint.config.js
  components.json            shadcn config
  index.html                 entry HTML
  src/
    main.tsx                 app entry
    App.tsx                  BrowserRouter + routes
    index.css                Tailwind v4 `@theme inline` tokens
    api/
      client.ts              fetch wrapper (ApiError, NetworkError, request<T>)
      coerce.ts              Decimal-as-string → number at wire boundary
      deals.ts               importDeals, listDeals, getLocations
      analytics.ts           getMarketSummary
    components/
      atoms/                 OutlierBadge, Spinner
      molecules/             Combobox, FormField, StatCard, ErrorBanner
      organisms/             NavLayout, FilterBar, DealsTable, DealDrawer,
                             CityStateForm, Pagination, ImportResults,
                             JsonInput, LeaseTypeBreakdown
      ui/                    shadcn primitives
    hooks/                   useDebounced, useDealsUrlState
    lib/                     dealsFormat, cityStateForm, toast, utils
    pages/                   ImportPage, DealsExplorerPage, MarketSummaryPage
    types/                   deals, dealsExplorer
  tests/
    __fixtures__/            wireShapes.ts
    api/                     client, deals, analytics, coerce, moduleReload
    components/molecules/    Combobox
    hooks/                   useDebounced
    lib/                     cityStateForm, dealsFormat
```
