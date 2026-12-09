# API

Follow the repository root `AGENTS.md`. This service does not send live orders, hold funds, or call an exchange.

Use `uv` from `apps/api`, not pip.

- Sync: `uv sync`
- Test: `uv run pytest`
- Lint: `uv run ruff check .`
- Format: `uv run ruff format --check .`
- Dev: `uv run uvicorn api.main:app --reload --host 127.0.0.1 --port 8000`
