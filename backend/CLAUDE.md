# Backend — Deal Intake & Explorer

Python service that ingests messy CRE deal JSON, normalizes it, and exposes a small API.
Spec: `../ASSIGNMENT.md`. Execution plan: `../TODO.md` (authoritative — update it when decisions change).

## Engineering principles

**Persona.** Think like a senior software engineer who applies industry best practices — SOLID, KISS, DRY, YAGNI, Clean Code, and Design Patterns — where they pay for themselves, not as ritual.

**Search before you create.** Before adding any module, class, function, schema, constant, dependency, or fixture, grep the codebase and skim `../TODO.md` / `../ASSIGNMENT.md`. If it already exists, has a near-equivalent, or is already planned, reuse or extend it. Do not fork. Duplication is a failure, not a shortcut.

**Bias toward** readability, reusability, and clear organization. Every file should read like one author wrote it with taste. Names carry meaning; comments are rare and only explain *why* when non-obvious.

**Actively refactor away** disorganized code, hacks left in place, dead code, duplicated logic, commented-out blocks, and stale TODOs. If the cleanup fits the current change's scope, do it now; if it's larger, log it as a task in `../TODO.md` rather than leaving rot in the tree.

## Tech stack (locked)

- Python 3.12, FastAPI, Uvicorn
- **`psycopg[binary]` + `psycopg-pool` on PostgreSQL 16 — raw parameterized SQL, no ORM**
- **Pydantic v2** for all data-model validation/serialization (see "Data model" below)
- `pydantic-settings` for config, `usaddress` for address parsing, `python-dateutil` for dates
- `uv` for deps; `pytest` + `httpx` for tests; `ruff` for lint
- Docker Compose runs everything locally

## Data model

Two layers, both are "data models":

1. **SQL schema** (`app/sql/schema.sql`) — persistence only. Tables: `tenants`, `properties`, `deals`.
   Plain DDL: `CREATE TABLE`, `CREATE TYPE lease_type AS ENUM (...)`, `CREATE INDEX`. Loaded on startup
   via `psycopg` (`cur.execute(open("schema.sql").read())`). No ORM, no migrations framework — schema
   changes mean editing `schema.sql` and recreating the DB volume (take-home scope).

2. **Pydantic v2 models** (`app/schemas/`) — every boundary crossing:
   - `RawDealIn` — loose (`Any`-typed fields) for `POST /deals/import` input.
   - `NormalizedDeal` — strict output of the normalization pipeline (canonical types).
   - `DealOut`, `ImportReport`, `MarketSummary`, `RowError` — API responses.
   - `Settings(BaseSettings)` — env config.

**Rule:** no dict/tuple/untyped-dataclass crosses a module boundary. If data is flowing between
validate → normalize → persist → respond, it is a Pydantic model. DB rows come back as `dict` (via
`psycopg.rows.dict_row`) and are converted to Pydantic via `Model.model_validate(row)`.

Canonical field types (enforce in Pydantic, not just SQL):

- `size_sqft: int`
- `rent_psf: Decimal | None` (2dp; `None` means unparseable, flagged)
- `lease_type: LeaseType` (`NNN | GROSS | MODIFIED | UNKNOWN`)
- `start_date: date`, `term_months: int`

Deal fields (per spec): tenant name, address (street/city/state/zip), `size_sqft`, `rent_psf`,
`lease_type`, `start_date`, `term_months`, `source`, `created_at`/`updated_at`.

## Normalization

The raw input is **untrusted**. Full rules in `../TODO.md` → "Normalization spec (authoritative)".
Key invariants:

- Accumulate row errors, **don't fail fast** — `POST /deals/import` reports every problem per row.
- Order: size → lease_type → rent (rent's `/mo` path needs size).
- `rent_psf` monthly conversion: `(monthly * 12) / size_sqft`, rounded to 2dp.
- Address via `usaddress`; commaless inputs like `"455 Brickell Ave Miami FL"` must parse.
- Missing rent → store with `rent_psf=NULL` and `flags=["rent_unparseable"]`. Missing address → reject.

## API endpoints

Spec'd in `../ASSIGNMENT.md`. Stable shapes:

- `POST /deals/import` → `ImportReport { imported, skipped_duplicate, invalid: [RowError] }`
- `GET /deals` → paginated `{ items, total, page, page_size }` with filters city/state/sqft/rent/lease_type/search + sort (`rent_psf|size_sqft|created_at`, `asc|desc`). Each item includes `is_outlier: bool` (z-score >2 within the (city, state) partition, n≥5, stddev>0, computed after WHERE).
- `GET /analytics/market-summary` → `{ deal_count, avg_rent_psf, median_rent_psf, lease_type_breakdown }` (median via SQL `percentile_cont`)
- `GET /healthz` → `{status, db}`

**Auth.** `/deals/*` and `/analytics/*` go through `require_api_key` (see `app/security.py`). When `settings.api_key` is empty or unset, the dep is a no-op (dev default). When set, every request must carry `X-API-Key`; mismatch → 401. `OPTIONS` preflight bypasses the check. `/healthz` stays public. Key comparison is `secrets.compare_digest` (constant time).

## Dedupe

Key: `sha256(lower(tenant) || '|' || street || '|' || city || '|' || state || '|' || start_date)`
stored as `deals.dedupe_hash` with a unique index. In-batch: first wins. Cross-batch:
`INSERT … ON CONFLICT (dedupe_hash) DO NOTHING`. Duplicates are **skipped, not errors**.

## Layout

```
backend/
  app/
    main.py              # app factory, startup → init_db (loads schema.sql)
    config.py            # Settings (pydantic-settings) — includes optional api_key
    db.py                # psycopg-pool ConnectionPool, get_db() dependency, init_db()
    enums.py             # LeaseType (shared by Pydantic + SQL enum name)
    security.py          # require_api_key dependency — optional X-API-Key auth, OPTIONS exempt
    sql/
      schema.sql         # DDL: CREATE TYPE lease_type, CREATE TABLE tenants/properties/deals, indexes
      queries/           # one .py per domain: deals.py, analytics.py, import_.py — each holds SQL string constants
    schemas/             # Pydantic v2
    normalize/           # size.py, rent.py, lease_type.py, address.py, deal.py
    services/            # import_deals.py, deals.py, analytics.py — compose SQL + Pydantic
    routers/             # deals.py, analytics.py, health.py
  tests/                 # mirrors app/
  pyproject.toml
  Dockerfile
```

## Conventions

- **Raw parameterized SQL only.** Every query uses `%s` placeholders via `cur.execute(sql, params)`. Never concatenate user input into a SQL string; never use f-strings on SQL. Identifiers that must be dynamic (sort columns, ORDER direction) come from a small allow-list dict, not user strings.
- **Connection pool.** `psycopg_pool.ConnectionPool` at module scope. `get_db()` yields a connection from the pool with `row_factory=dict_row`. One transaction per request (`with conn.transaction():`).
- **One SQL statement per constant.** Query strings live in `app/sql/queries/<domain>.py` as named constants (`LIST_DEALS_SQL`, `INSERT_DEAL_SQL`). Services import and execute them; never define SQL inline in a service beyond trivial helpers.
- **No Alembic, no ORM migrations.** Schema changes = edit `schema.sql` and `docker compose down -v && up` (destructive, documented tradeoff).
- **Pydantic v2 only** (`model_config`, `field_validator`, `model_validate`). No v1 syntax.
- **Pagination/filtering built with SQL fragments**, composed via `psycopg.sql.SQL`/`Composed` (no string templating). Dynamic WHERE is a list of predicates joined with `AND`; dynamic ORDER BY maps an allow-listed key to a known SQL fragment.
- Row-level errors use codes (`size_unparseable`, `address_missing`, `start_date_invalid`, ...), not free text.
- Enums live in one place (`app/enums.py`) and are imported by Pydantic schemas. The SQL enum type (`CREATE TYPE lease_type AS ENUM (...)`) is defined in `schema.sql` with matching values.

## Dev commands

- Run: `docker compose up` (from repo root) → backend on `:8000`
- Tests: `uv run pytest` (or `pytest` inside the container)
- Lint: `uv run ruff check .`
- Seed: pipe `../raw_deals.json` to `POST /deals/import`

## When implementing

- Update `../TODO.md` checkboxes as phases complete; it's the source of truth for status.
- Prefer editing existing modules over adding new abstractions — this is a take-home, not a platform.
- Tests focus on normalizers (unit) + one end-to-end `POST /deals/import` integration test.
