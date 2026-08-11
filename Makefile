.DEFAULT_GOAL := start

PNPM ?= pnpm
DOCKER ?= docker
COMPOSE := $(DOCKER) compose -p miaoma-rag-action -f infra/docker-compose.yml
PACKAGE_MANIFESTS := package.json pnpm-lock.yaml pnpm-workspace.yaml \
	$(wildcard apps/*/package.json) \
	$(wildcard packages/*/package.json)

.PHONY: start install db stop logs dev test typecheck build help

# Install dependencies when the lockfile or a workspace manifest changes.
node_modules/.modules.yaml: $(PACKAGE_MANIFESTS)
	$(PNPM) install --frozen-lockfile

install: node_modules/.modules.yaml

db:
	$(COMPOSE) up -d postgres

dev:
	$(PNPM) dev

# `make` and `make start` both start the complete development environment.
start: install db
	@echo Web: http://localhost:5173
	@echo API: http://localhost:3001
	$(PNPM) dev

stop:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f postgres

test:
	$(PNPM) test

typecheck:
	$(PNPM) typecheck

build:
	$(PNPM) build

help:
	@echo make          Start PostgreSQL, API, and Web
	@echo make start    Same as make
	@echo make stop     Stop PostgreSQL
	@echo make logs     Follow PostgreSQL logs
	@echo make test     Run all tests
	@echo make typecheck Run TypeScript checks
	@echo make build    Build all workspaces
