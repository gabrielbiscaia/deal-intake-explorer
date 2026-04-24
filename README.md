# Deal Intake & Explorer

Imports messy commercial real-estate deal JSON, normalizes it into a 3-table Postgres schema, and serves a small API plus a React UI for importing, filtering, and summarizing deals.

## Quick start

Prereqs: Docker + Docker Compose, GNU make, `curl`, `jq`.

```bash
make up           # start db + backend + frontend (detached)
make seed         # POST raw_deals.json → expect 14 imported, 3 duplicates, 1 invalid
open http://localhost:5173
```

Run `make` with no arguments to list every target. The common flow is `up → seed → (work) → down`.

| Target      | Purpose                                                                 |
|-------------|-------------------------------------------------------------------------|
| `up`        | Start db + backend + frontend in the background (builds if needed).     |
| `down`      | Stop the stack. Data persists in the `pgdata` volume.                   |
| `restart`   | Restart every service in place.                                         |
| `rebuild`   | Force-rebuild images and recreate containers.                           |
| `reset-db`  | **Destructive.** Stop the stack and wipe the database volume.           |
| `ps`        | Show service status.                                                    |
| `logs`      | Tail logs from every service (Ctrl+C to exit).                          |
| `seed`      | POST `raw_deals.json` to `/deals/import` (forwards `$API_KEY` if set).  |
| `psql`      | Open a psql shell inside the db container.                              |
| `test`      | Run `pytest` (backend) + `vitest` (frontend) inside the containers.     |
| `lint`      | Run `ruff` (backend) + `eslint` (frontend).                             |

## Architecture

```
┌─────────┐    ┌─────────────┐    ┌──────────────┐    ┌────────────────┐
│ browser │──▶│ Vite :5173   │──▶│ FastAPI :8000│──▶│ Postgres :5432 │
│         │   │ React 19     │   │ + psycopg    │   │ tenants        │
│         │   │ Tailwind v4  │   │ raw SQL      │   │ properties     │
└─────────┘   └─────────────┘    └──────────────┘   │ deals          │
                                                    └────────────────┘
```

`POST /deals/import` flow: raw JSON → normalization pipeline (size → lease_type → rent → address via `usaddress` → date → term) accumulates per-row errors → in-batch dedupe (first wins) → upsert tenants + properties → `INSERT deals ON CONFLICT (dedupe_hash) DO NOTHING` → structured `ImportReport`. Backend internals: [`backend/README.md`](./backend/README.md).

Data persistence: the `pgdata` named volume survives `make down`. Only `make reset-db` wipes it. The test database `deals_test` is recreated automatically from [`db/init/01-create-test-db.sql`](./db/init/01-create-test-db.sql) on every fresh volume.

## Repo layout

```
backend/          FastAPI + psycopg service (raw SQL, no ORM)
frontend/         React 19 + Vite + Tailwind v4 + shadcn/ui + Sonner
db/init/          First-boot SQL run by the Postgres container
docker-compose.yml
Makefile          `make help` lists every target
raw_deals.json    18 intentionally messy seed records
```

## Key tradeoffs

- **Raw SQL over an ORM.** SQL is flagged as an evaluation signal; queries live as named constants and use `psycopg.sql.Composed` for dynamic fragments. See [`backend/README.md`](./backend/README.md).
- **`schema.sql` on startup, not Alembic.** Idempotent DDL works for a take-home. Schema changes require `make reset-db`.
- **Exact-match dedupe** on `sha256(lower(tenant)|street|city|state|start_date)` — safe but brittle. Fuzzy matching is deferred.
- **Accumulated row errors, not fail-fast.** `POST /deals/import` returns HTTP 200 with every bad row listed by index + error code.
- **CORS wildcard for dev.** Deployment origin is unknown.
- **Tailwind v4 + shadcn/ui + Sonner + lucide-react.** No per-component CSS. Dark mode follows `prefers-color-scheme` (no toggle).

## What I would do next

- Alembic migrations (versioned schema instead of wipe-and-recreate).
- Bulk-import batching via `execute_values` and staged upserts (currently 3 round-trips per row).
- Fuzzy tenant and property dedup (`pg_trgm` or embedding-based).
- Address geocoding for canonical form and a future map UI.
- Per-user auth (OAuth or JWT) to replace the static `API_KEY`.
- Frontend: analytics charts, column picker, CSV export.

Longer list in [`backend/README.md`](./backend/README.md).
