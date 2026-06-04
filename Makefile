.PHONY: up up-dev down build test-api test-digitizer migrate migrate-create seed logs-api logs-worker logs-digitizer shell-api shell-digitizer format lint type-check

up:
	docker compose up -d

up-dev:
	docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d

down:
	docker compose down -v

build:
	docker compose build --no-cache

test-api:
	cd api && npm test

test-digitizer:
	cd digitizer && python -m pytest tests/ -v

migrate:
	cd api && npx node-pg-migrate up

migrate-create:
	@if [ -z "$(name)" ]; then echo "Usage: make migrate-create name=<name>"; exit 1; fi
	cd api && npx node-pg-migrate create $(name)

seed:
	cd api && npx ts-node src/scripts/seed.ts

logs-api:
	docker compose logs -f api

logs-worker:
	docker compose logs -f worker

logs-digitizer:
	docker compose logs -f digitizer

shell-api:
	docker compose exec api sh

shell-digitizer:
	docker compose exec digitizer bash

format:
	cd api && npm run format
	cd frontend && npm run format

lint:
	cd api && npm run lint
	cd frontend && npm run lint

type-check:
	cd api && npm run type-check
	cd frontend && npm run type-check
