# Deal Intake & Explorer

Imports messy commercial real-estate JSON, normalizes it into a 3-table Postgres schema, and exposes a small API + 3-page React UI for importing, filtering, and summarizing deals. Assignment spec: [ASSIGNMENT.md](./ASSIGNMENT.md). Execution roadmap: [TODO.md](./TODO.md).

## Quick start

Prereqs: Docker, make, curl, jq.

```bash
cp .env.example .env   # optional; defaults work
make up                # db + backend + frontend, detached
docker compose ps      # db should be healthy, backend/frontend running
make seed              # POSTs raw_deals.json; expect 14 imported, 3 skipped duplicates, 1 invalid (missing address)
open http://localhost:5173
```

Other targets:

```bash
make down    # stop the stack
make logs    # tail all services
make test    # backend tests (requires `make up` first)
make lint    # ruff (backend) + eslint (frontend)
```

## Architecture overview

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   browser    │───▶│  Vite :5173  │───▶│ FastAPI :8000│
└──────────────┘    │  (React)     │    │  + psycopg   │
                    └──────────────┘    └──────┬───────┘
                                               ▼
                                        ┌──────────────┐
                                        │ Postgres :5432│
                                        │ tenants       │
                                        │ properties    │
                                        │ deals         │
                                        └──────────────┘
```

`POST /deals/import` flow: raw JSON → normalize pipeline (size → lease_type → rent → address via usaddress → date → term) accumulates row errors → in-batch dedupe (first wins) → upsert tenants + properties → `INSERT deals ON CONFLICT (dedupe_hash) DO NOTHING` → structured `ImportReport`. Depth: [backend/README.md](./backend/README.md).

## Repo layout

```
backend/        FastAPI + psycopg service (raw SQL, no ORM)
frontend/       React 19 + Vite + Tailwind v4 + shadcn/ui + Sonner
docker-compose.yml
Makefile        up | down | logs | seed | test | lint
raw_deals.json  18 intentionally messy seed records
ASSIGNMENT.md   original take-home spec
TODO.md         phased execution plan + normalization rules
```

## Key tradeoffs

- Raw SQL over an ORM — the spec flags SQL as an evaluation signal. See [backend/README.md](./backend/README.md).
- `schema.sql` on startup instead of Alembic — take-home scope; schema changes require `docker compose down -v`.
- Exact-match dedupe on `sha256(lower(tenant)|street|city|state|start_date)` — safe but brittle; fuzzy matching deferred.
- CORS `allow_origins=["*"]` for dev — deployment origin isn't known.
- Tailwind v4 + shadcn/ui + Sonner (toasts) + lucide-react (icons) — no per-component CSS files, theme tokens in `frontend/src/index.css` via `@theme inline`. Dark mode follows `prefers-color-scheme` — no toggle.
- Accumulated row errors, not fail-fast — `POST /deals/import` returns HTTP 200 with every bad row listed.

## What I'd do next

- Alembic migrations (versioned schema instead of `DROP VOLUME && CREATE`).
- Bulk-import batching (currently 3 round-trips/row; `execute_values` + staged upserts for 10k+).
- Fuzzy tenant/property dedupe (`pg_trgm` or embedding-based).
- Address geocoding for canonical form + future map UI.
- Per-user auth (OAuth/JWT) to replace the static API key.
- Frontend: analytics charts, column-picker, CSV export.

Longer list lives in [backend/README.md](./backend/README.md).

Already shipped (previously on this list): static API-key auth (opt-in via `API_KEY` env), anomaly flags on deals, URL-synced filters, row-detail drawer.

## Links

- [ASSIGNMENT.md](./ASSIGNMENT.md)
- [TODO.md](./TODO.md)
- [backend/README.md](./backend/README.md)
