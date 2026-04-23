# Deal Intake & Explorer — Backend

Python service that ingests messy commercial real-estate deal JSON, normalizes it, and exposes a small API. The frontend (separate) consumes this backend.

Full engineering conventions live in [`CLAUDE.md`](./CLAUDE.md). Spec lives in the root [`ASSIGNMENT.md`](../ASSIGNMENT.md).

---

## Setup

Two supported paths: **Docker Compose** (one command) or **local Postgres + venv** (if you can't run Docker).

### Option A — Docker Compose (recommended)

```bash
cp .env.example .env   # only needed if the defaults don't match your setup
docker compose up --build -d
curl localhost:8000/healthz           # {"status":"ok","db":"ok"}
curl -X POST localhost:8000/deals/import \
     -H "Content-Type: application/json" \
     --data @raw_deals.json | jq
```

Services come up as `db` (Postgres 16 on `:5432`) and `backend` (FastAPI on `:8000`). The backend auto-loads `app/sql/schema.sql` on startup. `raw_deals.json` is mounted read-only at `/raw_deals.json` for in-container tests — outside `/app` so it isn't shadowed by the `./backend:/app` source bind-mount.

### Option B — Local Postgres + venv

```bash
# 1. Start Postgres and create the role + databases
brew install postgresql@16
brew services start postgresql@16
psql -d postgres -c "CREATE ROLE deals LOGIN PASSWORD 'deals' CREATEDB;"
createdb -O deals deals
createdb -O deals deals_test

# 2. Install Python deps into the venv
cd backend
python3 -m venv .venv
./.venv/bin/pip install -e ".[dev]"

# 3. Point the app at the local DB and boot
# (.env at repo root — created for you if missing)
export DATABASE_URL="postgresql://deals:deals@localhost:5432/deals"
export TEST_DATABASE_URL="postgresql://deals:deals@localhost:5432/deals_test"
./.venv/bin/uvicorn app.main:app --reload --port 8000

# 4. Seed and play
curl -X POST localhost:8000/deals/import -H "Content-Type: application/json" \
     --data @../raw_deals.json | jq
```

### Running tests

```bash
cd backend
./.venv/bin/pytest          # 85 tests, ~0.2s
```

Tests hit a real `deals_test` database — no mocking, because a take-home about normalization and SQL is exactly the wrong place to mock SQL.

---

## Architecture

```
┌──────────────┐
│  HTTP JSON   │
└──────┬───────┘
       ↓
┌──────────────────────┐
│ FastAPI router       │   routers/{health,deals,analytics}.py
│ + Pydantic v2 I/O    │   schemas/* — every boundary is a Pydantic model
└──────┬───────────────┘
       ↓ get_db()
┌──────────────────────┐
│ psycopg ConnectionPool│  db.py — open=False, dict_row, one tx/request
└──────┬───────────────┘
       ↓
┌──────────────────────┐
│ Service layer        │   services/{deals,analytics,import_deals}.py
│  composes SQL +      │   — raw parameterized SQL, psycopg.sql.Composed
│  marshals to Pydantic│     for dynamic fragments (WHERE/ORDER BY)
└──────┬───────────────┘
       ↓ named constants
┌──────────────────────┐
│ sql/queries/*.py     │   SQL string constants (one statement each)
│ sql/schema.sql       │   Idempotent DDL — DO-block + IF NOT EXISTS
└──────────────────────┘

Import flow (POST /deals/import):
raw dict → RawDealIn (Pydantic) → normalize_deal composer →
  size → lease_type → address → rent → start_date → term_months → tenant →
  NormalizedDeal | RowError
→ in-batch dedup (first wins) → UPSERT tenant → UPSERT property →
  INSERT deal ON CONFLICT DO NOTHING (cross-batch dedup via unique dedupe_hash)
```

### Data model

Three tables, normalized:

```
tenants                   properties                 deals
─────────                 ──────────                 ─────
id PK                     id PK                      id PK
name                      street                     tenant_id     FK → tenants
name_normalized UK        city                       property_id   FK → properties
created_at                state CHAR(2)              size_sqft
                          zip NULL                   rent_psf NUMERIC(10,2) NULL
                          address_hash UK            lease_type ENUM
                          created_at                 start_date
                                                     term_months
                                                     source NULL
                                                     flags JSONB
                                                     dedupe_hash UK  ← SHA-256 of
                                                     created_at       (tenant|street|city|
                                                     updated_at        state|start_date)
```

### Normalization contract

Canonical output types (enforced in Pydantic AND SQL):

| Field | Type | Unparseable |
|---|---|---|
| `size_sqft` | `int` | blocking — `size_unparseable` |
| `rent_psf` | `Decimal(10,2)` or `NULL` | non-blocking — stored as NULL with `flags=["rent_unparseable"]` |
| `lease_type` | `NNN \| GROSS \| MODIFIED \| UNKNOWN` | never errors; unknown collapses to `UNKNOWN` |
| `address` | split into street/city/state/zip via `usaddress` | blocking — `address_missing` or `address_unparseable` |
| `start_date` | `date` (ISO or parseable via `dateutil`) | blocking — `start_date_invalid` |
| `term_months` | positive `int` | blocking — `term_months_invalid` |

Errors are **accumulated per row**, not fail-fast. `POST /deals/import` returns HTTP 200 with every per-row failure listed by index + tenant + error codes.

### Dedup

`dedupe_hash = sha256(lower(tenant) | lower(street) | lower(city) | lower(state) | start_date)` stored as a unique column. In-batch duplicates (same POST body): first wins. Cross-batch duplicates (re-import): `ON CONFLICT DO NOTHING` + count the no-inserts as `skipped_duplicate`.

### Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/healthz` | Connection pool + `SELECT 1`. Always public. |
| POST | `/deals/import` | Array of raw deals → `ImportReport`. Protected when `API_KEY` is set. |
| GET | `/deals` | Filters: `city`, `state`, `min_sqft`, `max_sqft`, `min_rent_psf`, `max_rent_psf`, `lease_type`, `search` (tenant/street/city ILIKE). Sort: `rent_psf \| size_sqft \| created_at` × `asc \| desc`. Paginate: `page` (≥1), `page_size` (1–100). Each item includes `is_outlier: bool` (z-score >2 within the (city, state) partition, n≥5, stddev>0, computed after WHERE). Protected when `API_KEY` is set. |
| GET | `/analytics/market-summary` | Required `city`, `state`. Optional `min_sqft`, `max_sqft`. Returns `deal_count`, `avg_rent_psf`, `median_rent_psf` (SQL `percentile_cont`), `lease_type_breakdown`. Protected when `API_KEY` is set. |

**Optional auth.** When the `API_KEY` env var is set (unset by default), protected routes require `X-API-Key: <value>`. Mismatch → `401 {"detail": "Invalid or missing API key"}`. `OPTIONS` preflight and `/healthz` are always public. Key comparison uses `secrets.compare_digest` (constant time). Lives in `app/security.py`.

Interactive docs: `http://localhost:8000/docs`.

---

## Key tradeoffs

**Raw SQL via psycopg, no ORM.** The spec highlights SQL and schema design as an evaluation signal, so hiding queries behind an ORM felt wrong. Queries live as named constants in `app/sql/queries/*.py`; dynamic fragments use `psycopg.sql.Composed` (never string concatenation), and sortable columns are gated by an allow-list dict to prevent injection.

**Pydantic v2 at every boundary.** Raw input (`RawDealIn`), normalized output (`NormalizedDeal`), API responses (`DealOut`, `ImportReport`, `MarketSummary`), and even config (`pydantic-settings`) are all Pydantic models. No untyped dicts cross module boundaries. DB rows come back as `dict_row` and convert via `Model.model_validate(row)`.

**Accumulated row errors, not fail-fast.** A single bad row does not abort the batch. `POST /deals/import` returns HTTP 200 with a structured `ImportReport` — every problem surfaced at once, with stable error codes (`size_unparseable`, `address_missing`, etc.) the frontend can key off.

**Non-blocking `rent_unparseable`.** Missing rent is a common broker-data reality (`"not provided"`). We store the deal with `rent_psf = NULL` and `flags = ["rent_unparseable"]`, then exclude it from `avg`/`median` in the analytics query. Alternative was rejecting the row — we preferred keeping the fact of the deal and surfacing the data-quality issue.

**No Alembic.** `schema.sql` is idempotent (DO-block guards `CREATE TYPE`, `IF NOT EXISTS` on tables/indexes) and loaded on app startup. For a take-home this is right. For a real service, a migration tool is non-negotiable — see "What I'd do next."

**Dedupe key is exact-match on lowercased strings.** `"Acme Corp"` and `"Acme Corporation"` create separate rows; `"1200 NW 7th Ave"` and `"1200 Northwest Seventh Avenue"` are separate properties. Fuzzy matching would introduce false positives (two real Acme stores in the same building with different lease dates would collapse). Exact match is safe but brittle.

**Service layer returns Pydantic, not raw rows.** Keeps DB details out of the router. Some teams write `select_one_as_pydantic` helpers to shave boilerplate; I kept the two `cur.execute → fetchone/fetchall → model_validate` round-trips visible because the dataset is small and the explicit code is easier to audit.

**CORS wildcard for dev.** The take-home's frontend port wasn't specified. `allow_origins=["*"]` stays permissive so any Vite/Next/custom port works. See "What I'd do next."

---

## What I'd do next

The stack is right for the spec's scale (40–80 rows). These become real concerns past that:

1. **Bulk import batching** (`app/services/import_deals.py`). Currently 3 round-trips per row (upsert tenant, upsert property, insert deal). At 10k rows that's ~15s. Switch to psycopg's `execute_values` / `copy` with a build-up-then-flush pattern: bulk upsert distinct tenants → map `name_normalized → id`, same for properties by `address_hash`, single VALUES-list INSERT with `RETURNING dedupe_hash` to classify each row as imported vs skipped.

2. **Alembic migrations.** Right now schema changes require dropping the volume. A real service needs versioned migrations with up/down, a `alembic_version` table, and CI-enforced no-drift checks.

3. **Tighten CORS.** `allow_origins=["*"]` ships because the deployment origin isn't known. Wire to a `CORS_ORIGINS` env var comma-list in `Settings`.

4. **Switch pool to `app.state`.** Current `pool` is module-global. Tests had to skip `with TestClient(app)` because `psycopg_pool.ConnectionPool` can't be reopened after close. The idiomatic FastAPI pattern is creating the pool in `lifespan` and storing in `app.state.pool`, with dependencies reading from `Request.app.state`. Tests inject their own.

5. **Fuzzy tenant / property deduplication.** Exact-match misses "Acme Corp" vs "Acme Corporation." Options: a `similarity()` threshold via `pg_trgm`, or an LLM pass on ambiguous pairs flagged for human review.

6. **Address geocoding.** `usaddress` tags tokens but doesn't validate. Upgrading to a geocoder (Smarty, Google, or a free `nominatim` cache) gives lat/lng + canonical form, which would let us dedupe "1200 NW 7th Ave" vs "1200 Northwest Seventh Avenue."

7. **Trigram GIN index on search fields.** `ILIKE '%x%'` forces a sequential scan today. `CREATE INDEX USING gin (tenant_name gin_trgm_ops)` would take search queries from linear to log-scale on large tables.

8. **Cache `/analytics/market-summary`.** Deterministic for a given (city, state, sqft_range) + dataset version. A 60-second in-memory cache (or Redis, if we're adding it for jobs) would take most repeat load off the DB.

9. **Background job for imports.** Large uploads (say, a 5k-row CSV) should return a job ID immediately and process async. Celery/RQ/arq + a `jobs` table with `status` and per-row progress.

10. **Rate limiting on `/deals/import`.** Trivial DoS surface — one client POSTing a 10MB body in a loop. `slowapi` or a reverse-proxy limiter solves it.

11. **Structured logging + request tracing.** Today uvicorn's access log is it. `structlog` + `request_id` middleware, ship to wherever logs land.

12. **Per-user auth.** The shipped static `API_KEY` is fine for locking down a dev/demo deploy, but real production needs per-user credentials (OAuth/JWT, session cookies) and revocation. The static key also inlines into the frontend bundle via `VITE_API_KEY` — anyone loading the SPA can read it. Treat it as "keep casual scrapers out," not as real authz.

13. **Richer anomaly scoring.** The shipped `is_outlier` is a boolean z-score flag computed at query time (partition by city+state, n≥5, |z|>2). Next steps: expose a numeric score, distinguish high-rent vs low-rent outliers, and add the reasoning in the API (e.g., "rent is 2.4σ above the Miami FL avg of $43/SF over 6 comparable deals"). Consider a materialized snapshot refreshed on import if query-time window cost becomes material at scale.

---

## Repo layout

```
backend/
  pyproject.toml, Dockerfile, CLAUDE.md, README.md (this file)
  app/
    main.py                  # FastAPI app factory, lifespan, exception handler
    config.py                # pydantic-settings; resolves `.env` from repo root
    db.py                    # psycopg ConnectionPool, get_db, init_db
    enums.py                 # LeaseType shared by Pydantic + SQL enum
    sql/
      schema.sql             # idempotent DDL
      queries/               # named SQL constants per domain
    schemas/                 # Pydantic v2 — every boundary type
    normalize/               # pure-function pipeline + error codes
    services/                # deals / analytics / import_deals
    routers/                 # health / deals / analytics
    utils/hashing.py         # dedupe_hash, address_hash
  tests/
    conftest.py              # per-session test pool, per-test tx rollback
    seeds.py                 # shared seed helper
    test_db.py               # schema idempotency
    normalize/               # 5 unit test files
    routers/                 # 4 router/integration test files
```
