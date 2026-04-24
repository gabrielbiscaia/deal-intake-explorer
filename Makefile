# Deal Intake & Explorer — developer entrypoint.
# `make` alone prints this help.
# `make seed` with API_KEY enabled: `API_KEY=<value> make seed`.

.DEFAULT_GOAL := help
.PHONY: help up down restart rebuild reset-db ps logs seed psql test lint

help:  ## Show this help.
	@awk 'BEGIN {FS = ":.*##"; printf "Usage: make <target>\n\nTargets:\n"} \
	     /^[a-zA-Z_-]+:.*?##/ { printf "  \033[36m%-10s\033[0m %s\n", $$1, $$2 }' \
	     $(MAKEFILE_LIST)

up:  ## Start db + backend + frontend in the background (builds if needed).
	docker compose up --build -d

down:  ## Stop the stack. Data persists.
	docker compose down

restart:  ## Restart every service in place.
	docker compose restart

rebuild:  ## Force-rebuild images and recreate containers.
	docker compose up --build -d --force-recreate

reset-db:  ## DESTRUCTIVE — stop stack AND wipe the database volume. Re-run `make seed` after.
	docker compose down -v

ps:  ## Show service status.
	docker compose ps

logs:  ## Tail logs from every service (Ctrl+C to exit).
	docker compose logs -f

seed:  ## POST raw_deals.json to /deals/import (forwards $$API_KEY if set).
	@curl -fsS -X POST http://localhost:8000/deals/import \
	      -H 'Content-Type: application/json' \
	      $(if $(API_KEY),-H 'X-API-Key: $(API_KEY)') \
	      --data @raw_deals.json | jq .

psql:  ## Open a psql shell inside the db container.
	docker compose exec db psql -U deals -d deals

test:  ## Run backend (pytest) and frontend (vitest) test suites.
	docker compose exec -T backend pytest
	docker compose exec -T frontend bun run test

lint:  ## Run ruff (backend) and eslint (frontend).
	docker compose exec -T backend ruff check .
	docker compose exec -T frontend bun run lint
