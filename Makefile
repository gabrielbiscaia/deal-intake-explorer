.PHONY: up down logs seed test lint

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

seed:
	curl -fsS -X POST http://localhost:8000/deals/import \
		-H 'Content-Type: application/json' \
		--data @raw_deals.json | jq .

test:
	docker compose exec -T backend pytest
	docker compose exec -T frontend bun run test

lint:
	docker compose exec -T backend ruff check .
	docker compose exec -T frontend bun run lint
