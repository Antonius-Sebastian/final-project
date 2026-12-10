# Analysis Room

Analysis Room is a local app for retail cryptocurrency investors and enthusiasts who want a balanced reading of one asset. You register, add the asset to a watchlist, and read a debate between a bullish case and a bearish case. The app then shows a recommendation with its reasoning. You can record a simulated paper trade, review past analyses in a journal, and compare those decisions with buy-and-hold. Learners can follow the same debate.

Paper trades use virtual cash. The app sends no live orders, holds no funds, and does not give financial advice. You keep the investment decision. This is a local app, not a production deployment.

The product description is in [docs/product.md](docs/product.md). Names are in [docs/glossary.md](docs/glossary.md). What the repository already does is in [docs/status.md](docs/status.md).

## Prerequisites

- Docker with Compose. `docker-compose.yml` starts PostgreSQL 17.
- Node.js 22, as in `.github/workflows/ci.yml`.
- pnpm 10.34.9, the `packageManager` in `apps/web/package.json`.
- Python 3.13, as in `apps/api/.python-version`, `apps/api/pyproject.toml`, and CI.
- uv.

## Setup

Run these commands from the repository root.

```bash
docker compose up -d postgres
cp apps/api/.env.example apps/api/.env
uv --directory apps/api sync
pnpm --dir apps/web install
```

Edit `apps/api/.env` and set `LLM_API_KEY` to your own key. Leave that file uncommitted.

Start the API:

```bash
uv --directory apps/api run uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
```

In a second terminal, from the repository root, start the web app:

```bash
pnpm --dir apps/web dev
```

## Open the app

Open http://localhost:3000. The web app proxies `/api` to http://127.0.0.1:8000. The API health check is `GET http://127.0.0.1:8000/health`.

Register with an email and password. After you sign in, the dashboard is the watchlist.

## Configuration

The API reads `apps/api/.env`. These are the names in `apps/api/.env.example`.

- `DATABASE_URL`: Postgres URL. The example matches the `postgres` service in `docker-compose.yml`. If this variable is unset, the API uses that same local database.
- `LLM_BASE_URL`: base URL for an OpenAI-compatible Chat Completions API. The example uses Google Gemini.
- `LLM_API_KEY`: server-side key for that API. An analysis needs this key. The key stays on the server.
- `LLM_MODEL`: model name. The example sets `gemini-flash-lite-latest`.
- `SESSION_COOKIE_SECURE`: Secure flag for the session cookie. Use `false` on this local HTTP app. Use `true` only when the site is served over HTTPS.
- `SUPERUSER_EMAIL`: optional. On startup, the account with this email becomes a super user and can set connector and LLM defaults at `/admin`.

## Checks

From the repository root:

```bash
pnpm --dir apps/web lint
pnpm --dir apps/web typecheck
uv --directory apps/api run pytest
uv --directory apps/api run ruff check .
uv --directory apps/api run ruff format --check .
```

Web unit tests, the same command as CI:

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --experimental-strip-types --test apps/web/lib/*.test.ts
```

CI is defined in `.github/workflows/ci.yml`. It runs the web checks and the web build, and for the API it runs lint, the format check, and the package build. It does not run the API tests.
