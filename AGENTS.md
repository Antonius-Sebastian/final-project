# Agent instructions

This repository is a decision-support and educational platform for cryptocurrency analysis. It records simulated paper trades and backtests. It does not send live orders, hold funds, or give financial advice.

Requirements, names, and undecided choices live in `docs/product.md`, `docs/glossary.md`, and `docs/open-decisions.md`. Read those before changing behavior. Do not copy product scope into this file.

## Commands

Run these from the repository root.

| Intent | Command |
|---|---|
| Install web dependencies | `pnpm --dir apps/web install` |
| Web dev server | `pnpm --dir apps/web dev` |
| Web lint | `pnpm --dir apps/web lint` |
| Web types | `pnpm --dir apps/web exec tsc --noEmit` |
| Install API dependencies | `uv --directory apps/api sync` |
| API tests | `uv --directory apps/api run pytest` |
| API lint | `uv --directory apps/api run ruff check .` |
| API format check | `uv --directory apps/api run ruff format --check .` |
| API dev server | `uv --directory apps/api run uvicorn api.main:app --reload --host 127.0.0.1 --port 8000` |
| Postgres | `docker compose up -d postgres` |

Use `pnpm` for `apps/web` and `uv` for `apps/api`. The API health check is `GET /health`.

## Boundaries

- Ask before adding, removing, or upgrading a dependency.
- Ask before changing requirements in `docs/product.md`.
- If a task needs an item in `docs/open-decisions.md`, ask. Do not pick a vendor, model, debate length, backtest rule, or login design in code.
- API keys and provider credentials stay on the server. Do not commit `.env` files. `.env.example` may be committed.
- Do not commit unless the user asks.
- Run the lint and test commands for the app you changed before finishing.
