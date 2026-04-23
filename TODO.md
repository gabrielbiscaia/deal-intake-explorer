# TODO — Deal Intake & Explorer

Working roadmap. Each item is sized to be independently verifiable. Check items off as we go.

---

## Locked-in decisions

- **Runtime:** Docker + docker-compose for everything (Postgres, backend, frontend).
- **Database:** PostgreSQL 16.
- **Backend:** FastAPI (Python 3.12), SQLAlchemy 2.0 (sync), Pydantic v2, `psycopg[binary]` driver, `uv` for dep management (falls back to `pip` if user prefers).
- **Frontend:** React 19 + TypeScript + Vite 8 (already scaffolded), React Router, `fetch`-based API client (no axios), CSS Modules for styling (no heavy UI framework).
- **Schema lifecycle:** `Base.metadata.create_all()` on startup. No Alembic (explicit tradeoff — see README "What I'd do next").
- **Tests:** `pytest`. Focused unit tests on normalization + one integration test for `POST /deals/import`.
- **Dedupe key:** `(normalized_tenant_name, normalized_address_hash, start_date)`. First-write-wins; subsequent duplicates are reported as `skipped` with the existing deal id.
- **Landing route:** `/` renders `ImportPage` rather than redirecting to `/explorer` (earlier draft). A fresh user with no data imported sees Import first; once data is present they navigate to Deals Explorer via the nav.

## Open decisions (resolve before starting the referenced phase)

- **[Phase 3] Address parsing:** use the `usaddress` library (robust US parser, MIT-licensed) vs. hand-rolled regex with graceful fallback. **Default: `usaddress`** — far more robust for inputs like `"455 Brickell Ave Miami FL"` (no commas).
- **[Phase 3] Rows with no rent (`"not provided"`):** store the deal with `rent_psf = NULL` and a `flags` column listing `"rent_unparseable"`, OR reject. **Default: store + flag.** Keeps the data; surfaces the quality issue; keeps analytics honest (filter nulls from average).
- **[Phase 3] Rows with blank address:** reject (can't dedupe, can't geofilter). Returned as a row-level error.
- **[Phase 10] UI density:** minimal custom CSS or a small component library? **Default: minimal custom CSS + CSS Modules.** Take-home scope.

---

## Normalization spec (authoritative)

Order matters: **size first**, then rent (monthly-rent format requires size).

### `size_sqft: int | None`
- Strip `"sf"`, `"SF"`, whitespace, commas.
- Parse remaining digits as int.
- If no digits → `None` → row error `"size_unparseable"`.

### `lease_type: enum(NNN | GROSS | MODIFIED | UNKNOWN)`
- Lowercase + strip.
- Match on normalized token:
  - `nnn`, `triple net`, `triple-net` → `NNN`
  - `gross`, `gross lease` → `GROSS`
  - `modified`, `modified gross`, `mod gross`, `mg` → `MODIFIED`
  - empty / anything else → `UNKNOWN` (not an error — UNKNOWN is a valid canonical value per spec).

### `rent_psf: Decimal | None`
Requires `size_sqft` to be known for the `/mo` path.
- Strip `$`, whitespace, `/SF`, `/sf`, `per SF` variants.
- Cases:
  - `"34"`, `"$34"`, `"$34/SF"`, `"$42.50/SF"`, `"$22 / sf"` → parse number → `rent_psf`.
  - `"45000/mo"`, `"37500 / mo"`, `"36000/mo"` → parse number → annualize + divide by `size_sqft`: `(monthly * 12) / size_sqft`.
  - `"not provided"`, `""`, `None` → `None` + flag `"rent_unparseable"`.
- Round to 2 decimals for storage consistency.

### `address → {street, city, state, zip}`
- Use `usaddress.tag()`; map to fields.
- If parsing fails or street/city/state missing → row error `"address_unparseable"`.
- Empty string → row error `"address_missing"`.

### `start_date: date`
- Parse ISO `YYYY-MM-DD`. If fails → row error `"start_date_invalid"`.

### `term_months: int`
- Accept `int` or numeric string. If fails → row error `"term_months_invalid"`.

### `tenant_name`
- `str.strip()`. Case-preserved for display, but dedupe key uses `lower()`.

### `source`
- Pass through (free text). Used for audit only, never for dedupe.

### Dedupe
- Compute key `sha256(lower(tenant_name) || '|' || normalized_address_street || '|' || city || '|' || state || '|' || start_date.isoformat())`.
- Store as `dedupe_hash` column with a unique index.
- In-batch dedupe: first occurrence wins, rest reported as `skipped_duplicate_in_batch`.
- Cross-batch: `INSERT … ON CONFLICT (dedupe_hash) DO NOTHING`, then report rows where nothing was inserted as `skipped_duplicate_existing`.

---

## Phases

### Phase 0 — Project hygiene
- [x] Add proper root `.gitignore` (Python, Node, env, IDE, Docker volumes).
- [x] Move `raw_deals.json` to `backend/seed/raw_deals.json` (keep a root copy? no — one source of truth, import path via CLI flag).
- [x] Create `.env.example` at root listing `DATABASE_URL`, `VITE_API_BASE_URL`.

### Phase 1 — Backend skeleton (Docker + Postgres + FastAPI)
- [x] `backend/pyproject.toml` with deps: `fastapi`, `uvicorn[standard]`, `sqlalchemy>=2`, `psycopg[binary]`, `pydantic>=2`, `pydantic-settings`, `python-dateutil`, `usaddress`. Dev: `pytest`, `httpx`, `ruff`.
- [x] `backend/Dockerfile` — slim Python 3.12, install deps, run uvicorn with reload in dev.
- [x] `docker-compose.yml` at root: `db` (Postgres 16, volume, healthcheck), `backend` (depends_on db healthy, mounts `./backend`, exposes 8000).
- [x] `backend/app/config.py` — `Settings` via `pydantic-settings` reading `DATABASE_URL`.
- [x] `backend/app/db.py` — engine, `SessionLocal`, `get_db()` dependency, `init_db()` calling `create_all`.
- [x] `backend/app/main.py` — app factory, `/healthz` endpoint, `on_startup` → `init_db`.
- [x] Verify: `docker compose up` → `curl localhost:8000/healthz` returns `{"status":"ok","db":"ok"}`.

### Phase 2 — Data model
- [x] `backend/app/models/tenant.py` — `Tenant(id, name, name_normalized UNIQUE, created_at)`.
- [x] `backend/app/models/property.py` — `Property(id, street, city, state, zip, address_hash UNIQUE, created_at)`.
- [x] `backend/app/models/deal.py` — `Deal(id, tenant_id FK, property_id FK, size_sqft, rent_psf NUMERIC(10,2) NULL, lease_type ENUM, start_date, term_months, source, flags JSONB, dedupe_hash UNIQUE, created_at, updated_at)`.
- [x] Indexes: `deal(property.city, property.state)` composite (via `property_id` + property indexes on `city`,`state`), `deal(rent_psf)`, `deal(size_sqft)`, `deal(lease_type)`, `deal(created_at)`.
- [x] Python `LeaseType` enum mirrored to Postgres enum type.
- [x] Verify: restart stack → `\dt` in psql shows three tables with expected columns.

### Phase 3 — Normalization pipeline (core)
- [x] `backend/app/normalize/size.py` + unit tests covering `"10,000"`, `10000`, `"15,500 sf"`, `"12,000 SF"`, `""`, garbage.
- [x] `backend/app/normalize/lease_type.py` + unit tests for every observed variant.
- [x] `backend/app/normalize/rent.py` + unit tests: PSF formats, monthly formats with size dependency, `"not provided"`, `"$42.50/SF"`, decimal precision.
- [x] `backend/app/normalize/address.py` using `usaddress` + unit tests: commaless inputs, blank, partial.
- [x] `backend/app/normalize/deal.py` — `validate_and_normalize(raw: dict, index: int) -> Result[NormalizedDeal, RowError]`. Accumulates all row errors (not fail-fast) so import reports every problem at once.
- [x] Verify: `pytest backend/` green, coverage of each normalizer ≥ 90%.

### Phase 4 — `POST /deals/import`
- [x] `backend/app/schemas/import_.py` — `RawDealIn` (loosely typed; everything `Any` then normalized) and `ImportReport` response.
- [x] `backend/app/services/import_deals.py` — orchestrates: normalize batch → dedupe in-batch → upsert tenants/properties → insert deals with `ON CONFLICT dedupe_hash DO NOTHING` → build report.
- [x] `backend/app/routers/deals.py` — `POST /deals/import`.
- [x] Error payload shape: `{ imported: n, skipped_duplicate: n, invalid: [{index, tenant, errors: [code, ...]}] }`.
- [x] Verify: `curl -X POST -d @raw_deals.json localhost:8000/deals/import` → sensible counts (expect ~3 duplicates from Acme/Pulse/Atlas); `SELECT COUNT(*) FROM deals` matches `imported`.

### Phase 5 — `GET /deals`
- [x] Query params: `city`, `state`, `min_sqft`, `max_sqft`, `min_rent_psf`, `max_rent_psf`, `lease_type`, `search` (ilike on `tenant.name` OR concat of property address fields), `sort` (`rent_psf|size_sqft|created_at`), `order` (`asc|desc`), `page` (1-based), `page_size` (default 25, max 100).
- [x] Response: `{ items: [DealOut], total, page, page_size }`.
- [x] Eager-load tenant + property to avoid N+1.
- [x] Verify: hit with combined filters and confirm SQL is indexed (EXPLAIN shows index scans for the common paths).

### Phase 6 — `GET /analytics/market-summary`
- [x] Query params: `city` (required), `state` (required), `min_sqft`, `max_sqft`.
- [x] Response: `{ deal_count, avg_rent_psf, median_rent_psf, lease_type_breakdown: {NNN:n, GROSS:n, MODIFIED:n, UNKNOWN:n} }`.
- [x] Median via SQL: `percentile_cont(0.5) within group (order by rent_psf) filter (where rent_psf is not null)`.
- [x] Verify: response shape correct for `city=Miami&state=FL`.

### Phase 7 — Backend tests
- [x] `pytest` config + test DB fixture (override `get_db` to a disposable transaction; rollback after each test).
- [x] One integration test: POST subset of `raw_deals.json` → assert counts + errors.
- [x] One test per endpoint's happy path.

### Phase 8 — Frontend foundations
- [x] Install: `react-router-dom`.
- [x] `src/api/client.ts` — thin `fetch` wrapper reading `import.meta.env.VITE_API_BASE_URL`, throws typed errors.
- [x] `src/types.ts` — `Deal`, `LeaseType`, `ImportReport`, `MarketSummary` shapes matching backend.
- [x] `src/components/Layout.tsx` with nav: Import / Explorer / Market Summary.
- [x] Routes: `/` → redirect `/explorer`, `/import`, `/explorer`, `/market`.
- [x] Verify: `bun run dev` → nav between three placeholder pages works.

### Phase 9 — Import page
- [x] Textarea for paste + file input for `.json` upload; parse client-side before POST.
- [x] Submit → loading → show `ImportReport` summary cards (imported / skipped / invalid counts).
- [x] Errors table: index, tenant, error codes.
- [x] Verify: paste `raw_deals.json` → results render, counts match backend response.

### Phase 10 — Explorer page
- [x] Filter bar: city, state, sqft range, rent range, lease type select, search input.
- [x] Debounce search input (300ms). Apply other filters on blur/change.
- [x] Data table: tenant, address, city, state, size, rent_psf, lease_type, start_date, source.
- [x] Sortable columns (rent, size, created_at) — clicking a header toggles sort/order.
- [x] Pagination controls: prev / next / page size select / "showing X–Y of Z".
- [x] Empty state + loading skeleton + error banner.
- [x] Verify: change each filter and confirm the request URL and response narrow correctly.

### Phase 11 — Market Summary page
- [x] City + state inputs (text), optional sqft range.
- [x] On submit → stat cards: deal count, avg rent_psf, median rent_psf, lease-type breakdown (simple list with counts + % bar).
- [x] Verify: `Miami` + `FL` shows expected stats; empty result shows helpful message.

### Phase 12 — Polish
- [x] Consistent spacing, readable typography, responsive at ≥ 768px (mobile not required).
- [x] Loading + error + empty states on every data-fetching screen.
- [x] Basic favicon + page title.

### Phase 13 — Docker-compose (frontend) + dev ergonomics
- [x] Add `frontend` service to `docker-compose.yml` (vite dev server, exposes 5173, proxies to `backend:8000` via env var).
- [x] Root `Makefile` or `justfile` with `up`, `down`, `logs`, `seed`, `test`.
- [x] `seed` command: pipes `raw_deals.json` into `POST /deals/import` so a fresh clone → `make up && make seed` gives a populated app.

### Phase 14 — Final README
- [x] Setup instructions (prereqs, `docker compose up`, seed, URLs).
- [x] Architecture overview: folder layout, request flow, data model diagram (ASCII or mermaid).
- [x] Normalization rules reference (link into `TODO.md` or inline a summary).
- [x] Tradeoffs: sync SQLAlchemy, no Alembic, first-write-wins dedupe, `usaddress` failure modes, no auth, minimal UI styling.
- [x] **"What I'd do next":** Alembic migrations, background import jobs (Celery/RQ), address geocoding, anomaly detection on rent outliers, API auth, caching on analytics, frontend filter URL sync, property de-duplication across slightly different address spellings, observability.

---

## Rough time budget (~6h)

| Phase | Budget |
|---|---|
| 0–1 scaffolding | 30m |
| 2 data model | 20m |
| 3 normalization | 60m |
| 4 import endpoint | 45m |
| 5 deals endpoint | 30m |
| 6 analytics endpoint | 20m |
| 7 backend tests | 30m |
| 8 frontend foundations | 30m |
| 9 import page | 30m |
| 10 explorer page | 60m |
| 11 market summary | 20m |
| 12 polish | 15m |
| 13 compose + ergonomics | 15m |
| 14 README | 25m |

Totals ≈ 6h 10m. Buffer kept deliberately thin — cut scope on Phase 10 (skip row-detail modal) and Phase 12 (skip responsive tuning) if we run long.
